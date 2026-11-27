/**
 * CSP 21天闯关
 *
 * 把现成的单文件闯关页（public/csp21/app.html，5 MB 多）挂到站内，进度按登录账号存库：
 *   GET  /csp21              页面：读 app.html，在 <head> 里注入进度适配层
 *   GET  /csp21/api/progress 取当前用户存档
 *   POST /csp21/api/progress 存当前用户存档
 *
 * 页面本身的渲染/判分/重置逻辑一行都没改 —— 它原本把进度写在 localStorage，
 * 由 public/csp21/sync.js 自动转发到上面两个接口（见该文件头部注释）。
 *
 * 数据：集合 csp21，一条记录一个用户 { userId, state, updatedAt }。
 * state 就是页面 save() 出来的那份 JSON 原样存放，后端不解析内部结构，
 * 以后页面改版（加字段/改键名）后端不用跟着动。
 */
import { readFileSync } from 'fs';
import * as path from 'path';
import { Context, Handler, PRIV, db } from 'hydrooj';

const SLUG = 'csp21';
/** 页面自己用的 localStorage 键，注入适配层时原样告诉它 */
const LS_KEY = 'csp21_progress_v1';
/** 存档上限，防止有人往接口里灌大对象 */
const MAX_STATE_BYTES = 512 * 1024;

/** 正文页特意不放在 public/ 下：public/ 会被原样复制到站点根目录静态提供，
 *  那样它就能被未登录直接打开（绕过登录，也没有服务器进度注入）。放 payload/ 里
 *  只由下面的 Handler 读盘返回。走静态的只有小体积的 sync.js。 */
const APP_FILE = path.resolve(__dirname, 'payload', 'app.html');
/** 用 package.json 的版本号当静态资源版本，绕开 public/ 的 24h 强缓存 */
const VERSION: string = JSON.parse(readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')).version;

const coll = db.collection('csp21');

/** app.html 有 5 MB 多，进程内缓存一份，别每个请求都读盘 */
let appHtmlCache: string | null = null;
function appHtml(): string {
    if (appHtmlCache === null) appHtmlCache = readFileSync(APP_FILE, 'utf8');
    return appHtmlCache;
}

/** 注入点：<meta charset="UTF-8"> 之后 —— 此时页面自己的 <script>（在 body 末尾）还没跑，适配层先跑 */
const ANCHOR = '<meta charset="UTF-8">';

function renderPage(state: any): string {
    const payload = JSON.stringify({
        key: LS_KEY,
        api: `/${SLUG}/api/progress`,
        state: state ?? null, // null = 这个账号还没有记录，页面回落到本地存档
    }).replace(/</g, '\\u003c'); // 状态里的 '<' 不能把 </script> 提前闭合

    const inject = `<script>window.__PG__=${payload};</script>`
        + `<script src="/${SLUG}/sync.js?v=${VERSION}"></script>`
        // 题解视频本地化后指向自建 OpenList，直链带 Content-Disposition: attachment，
        // 直接跳转会被当成下载；由它拦下点击改用页内播放器（见该文件头部注释）
        + `<script src="/${SLUG}/qvideoplay.js?v=${VERSION}"></script>`;

    const html = appHtml();
    const at = html.indexOf(ANCHOR);
    if (at < 0) return html + inject; // 兜底：head 结构万一变了也不至于整页失效
    const end = at + ANCHOR.length;
    return html.slice(0, end) + inject + html.slice(end);
}

function json(handler: Handler, payload: any, status = 200) {
    handler.response.status = status;
    handler.response.type = 'application/json';
    handler.response.body = JSON.stringify(payload);
}

class Csp21PageHandler extends Handler {
    async get() {
        const doc = await coll.findOne({ userId: this.user._id });
        this.response.template = null as any;
        this.response.type = 'text/html; charset=utf-8';
        this.response.body = renderPage(doc ? doc.state : null);
    }
}

class Csp21ProgressHandler extends Handler {
    /** 这两个接口故意不挂 PRIV_USER_PROFILE：那样未登录会被 302 到登录页，
     *  页面里的 XHR 自动跟随重定向后拿到登录页的 200，前端会误判成“已保存”。
     *  这里改成显式返回 401 JSON，前端才能如实提示“登录已过期”。 */
    private deny(): boolean {
        if (this.user.hasPriv(PRIV.PRIV_USER_PROFILE)) return false;
        json(this, { ok: false, error: '请先登录' }, 401);
        return true;
    }

    async get() {
        if (this.deny()) return;
        const doc = await coll.findOne({ userId: this.user._id });
        json(this, { ok: true, state: (doc && doc.state) || null });
    }

    async post() {
        if (this.deny()) return;
        const body: any = this.request.body || {};
        const state = body.state;
        if (!state || typeof state !== 'object' || Array.isArray(state)) {
            json(this, { ok: false, error: 'state 必须是对象' }, 400);
            return;
        }
        if (JSON.stringify(state).length > MAX_STATE_BYTES) {
            json(this, { ok: false, error: '进度数据过大' }, 413);
            return;
        }
        await coll.updateOne(
            { userId: this.user._id },
            { $set: { userId: this.user._id, state, updatedAt: new Date() } },
            { upsert: true },
        );
        json(this, { ok: true });
    }
}

export async function apply(ctx: Context) {
    ctx.Route('csp21', `/${SLUG}`, Csp21PageHandler, PRIV.PRIV_USER_PROFILE);
    ctx.Route('csp21_progress', `/${SLUG}/api/progress`, Csp21ProgressHandler);

    // 菜单入口（进「更多」分组）
    ctx.injectUI('Nav', 'csp21', { prefix: SLUG });

    ctx.i18n.load('zh', { csp21: 'CSP 21天闯关' });

    try {
        // userId 唯一：防止并发 upsert 插出两条重复记录
        await coll.createIndex({ userId: 1 }, { name: 'userId', unique: true });
    } catch (e) {
        // 建索引失败不影响使用（例如历史脏数据里已有重复 userId）
    }
}
