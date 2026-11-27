/* 题解视频播放器（csp21）
 *
 * 为什么要它：闯关页里那 41 个「题解视频」按钮本地化之后指向自建 OpenList 存储，
 * 而 OpenList 的直链响应头带 `Content-Disposition: attachment` —— 直接跳转会被浏览器
 * 当成「下载」而不是「播放」（原来指向网易 CDN 时是 inline，所以以前能直接打开播放）。
 * <video> 元素不受 Content-Disposition 影响，所以这里拦下点击，改用页内播放器播放。
 *
 * 页面上原本就是 <a class="qvideo" href="..." target="_blank">，这里只做事件委托，
 * 不改页面结构；弹窗里另外给了「在新窗口打开」的原始链接，保持原来的用法可退。
 */
(function () {
    'use strict';

    var MASK = 'qvideoplay-mask';

    function ensureDom() {
        var old = document.getElementById(MASK);
        if (old) return old;

        var style = document.createElement('style');
        style.textContent = [
            '#' + MASK + '{position:fixed;inset:0;z-index:2147483646;display:none;',
            '  align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.78);}',
            '#' + MASK + '.on{display:flex;}',
            '#' + MASK + ' .qvp-box{width:100%;max-width:1080px;}',
            '#' + MASK + ' video{width:100%;max-height:78vh;background:#000;border-radius:10px;display:block;}',
            '#' + MASK + ' .qvp-bar{display:flex;align-items:center;gap:12px;margin-top:10px;',
            '  color:#fff;font-size:14px;flex-wrap:wrap;}',
            '#' + MASK + ' .qvp-title{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
            '#' + MASK + ' a{color:#9fb4ff;text-decoration:none;}',
            '#' + MASK + ' a:hover{text-decoration:underline;}',
            '#' + MASK + ' button{cursor:pointer;border:1px solid rgba(255,255,255,.5);background:transparent;',
            '  color:#fff;border-radius:8px;padding:4px 14px;font-size:14px;font-family:inherit;}',
            '#' + MASK + ' button:hover{background:rgba(255,255,255,.14);}',
        ].join('\n');
        document.head.appendChild(style);

        var mask = document.createElement('div');
        mask.id = MASK;
        mask.innerHTML = '<div class="qvp-box">'
            + '<video controls playsinline preload="metadata"></video>'
            + '<div class="qvp-bar">'
            + '<span class="qvp-title"></span>'
            + '<a class="qvp-raw" target="_blank" rel="noopener">在新窗口打开</a>'
            + '<button type="button" class="qvp-close">关闭</button>'
            + '</div></div>';
        document.body.appendChild(mask);

        mask.addEventListener('click', function (e) {
            if (e.target === mask) close();
        });
        mask.querySelector('.qvp-close').addEventListener('click', close);
        return mask;
    }

    function open(url, label) {
        var mask = ensureDom();
        var video = mask.querySelector('video');
        mask.querySelector('.qvp-title').textContent = label || '';
        mask.querySelector('.qvp-raw').href = url;
        video.src = url;
        mask.classList.add('on');
        var p = video.play();
        if (p && p.catch) p.catch(function () { /* 自动播放被拦就交给用户点播放键 */ });
    }

    function close() {
        var mask = document.getElementById(MASK);
        if (!mask) return;
        var video = mask.querySelector('video');
        try { video.pause(); } catch (e) { /* ignore */ }
        video.removeAttribute('src');
        try { video.load(); } catch (e) { /* ignore */ }
        mask.classList.remove('on');
    }

    document.addEventListener('click', function (e) {
        var el = e.target;
        while (el && el !== document && !(el.classList && el.classList.contains('qvideo'))) el = el.parentNode;
        if (!el || el === document || !el.getAttribute) return;
        var href = el.getAttribute('href') || '';
        if (!href) return;
        e.preventDefault();
        var text = (el.textContent || '').replace(/\s+/g, ' ').trim();
        open(href, text);
    }, true);

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') close();
    });

    // 给页面里其它脚本（或排查问题时）留个口子
    window.__QVIDEOPLAY__ = { open: open, close: close };
})();
