# CSP 21 天闯关

> csp21 0.1.5 · HydroOJ 插件

新版自研插件：CSP 21 天闯关。把现成的单文件闯关页（21 天 / 3 阶段 / 127 题 / 195 个判分点）挂到站内，进度按登录账号存库（学生换电脑、换浏览器进度都不丢）。原页面渲染/判分/重置逻辑一行都没改 —— 它本来把进度写在 `localStorage['csp21_progress_v1']`，插件在 `<head>` 注入一层适配脚本，只拦这一个 key 的读写转发到服务器；服务器把整份存档原样存（不解析内部结构，页面将来改版后端不用跟着动）

## 演示视频

> [观看中文配音介绍视频](https://github.com/robinchen12/hydro-addon-csp21/releases/tag/video)（1280×720，约 1 分钟）

## 功能

- CSP 21 天闯关
- 把现成的单文件闯关页（21 天 / 3 阶段 / 127 题 / 195 个判分点）挂到站内，进度按登录账号存库（学生换电脑、换浏览器进度都不丢）
- 原页面渲染/判分/重置逻辑一行都没改 —— 它本来把进度写在 `localStorage['csp21_progress_v1']`，插件在 `<head>` 注入一层适配脚本，只拦这一个 key 的读写转发到服务器
- 服务器把整份存档原样存（不解析内部结构，页面将来改版后端不用跟着动）

## 路由

`/csp21`、`/csp21/api/progress`、`/csp21/katex/*`、`/csp21/qvideoplay.js`；顶部菜单「CSP 21天闯关」

## 安装

```bash
# 1. 放进 Hydro 的 addons 目录
git clone https://github.com/robinchen12/hydro-addon-csp21.git /root/.hydro/addons/csp21

# 2. 登记到 /root/.hydro/addon.json 的 addons 数组
#    形如 "/root/.hydro/addons/csp21"

# 3. 重启
pm2 restart hydrooj
```

## 配置

安装后在「控制面板 → 系统设置」中搜索 `csp21` 对应的配置项。部分插件需要先安装同站点的其他插件（如宠物/课程依赖硬币系统），请按「功能」一节说明准备。

## 兼容

- HydroOJ 5.x Community
- Node.js 18+

## License

MIT，详见 [LICENSE](./LICENSE)
