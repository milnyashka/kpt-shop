/*! sa-lightbox 1.0.0 - SellAuth theme lightbox glue for PhotoSwipe 5 */
(function () {
  'use strict';

  var CFG = null;
  var lb = null;
  var ctx = null;
  var probeCache = {};
  var cssDone = false;

  var STRUCTURE_CSS = [
    '.pswp__sa-filmstrip{position:absolute;left:0;right:0;bottom:0;z-index:10;display:flex;',
    'align-items:center;padding:10px 12px;overflow-x:auto;overflow-y:hidden;',
    'scrollbar-width:none;-webkit-overflow-scrolling:touch}',
    '.pswp__sa-filmstrip::-webkit-scrollbar{display:none}',
    '.pswp__sa-strip-inner{display:flex;gap:8px;margin:0 auto}',
    '.pswp__sa-thumb{flex:0 0 auto;width:64px;height:44px;padding:0;border:0;background:none;',
    'cursor:pointer;overflow:hidden;transition:opacity .2s ease,border-color .2s ease}',
    '.pswp__sa-thumb img{display:block;width:100%;height:100%;object-fit:cover}',
    '@media (max-width:640px){.pswp__sa-thumb{width:48px;height:34px}}',
    '.pswp__sa-caption{position:absolute;left:0;right:0;bottom:0;z-index:9;padding:12px 16px;',
    'text-align:center;pointer-events:none}',
    '.pswp--sa-strip .pswp__sa-caption{bottom:64px}',
    '@media (max-width:640px){.pswp--sa-strip .pswp__sa-caption{bottom:54px}}'
  ].join('');

  function injectCss() {
    if (cssDone) return;
    cssDone = true;
    var el = document.createElement('style');
    el.textContent = STRUCTURE_CSS;
    document.head.insertBefore(el, document.head.firstChild);
  }

  function srcOf(img) {
    return img.currentSrc || img.src;
  }

  function collect(img) {
    var root = img.closest('[' + CFG.groupAttr + ']');
    if (!root) return [img];
    var all = root.querySelectorAll(CFG.selector);
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.tagName !== 'IMG') continue;
      if (el.closest('.splide__slide--clone')) continue;
      out.push(el);
    }
    return out.length ? out : [img];
  }

  function dimsOf(img) {
    var attr = img.getAttribute('data-pswp-size');
    if (attr) {
      var p = attr.split('x');
      var w = +p[0], h = +p[1];
      if (w > 0 && h > 0) return { w: w, h: h };
    }
    if (img.naturalWidth > 0) return { w: img.naturalWidth, h: img.naturalHeight };
    return probeCache[srcOf(img)] || null;
  }

  function probe(url) {
    if (probeCache[url]) return Promise.resolve(probeCache[url]);
    return new Promise(function (resolve) {
      var i = new Image();
      i.decoding = 'async';
      i.onload = function () {
        var d = { w: i.naturalWidth, h: i.naturalHeight };
        if (d.w > 0) probeCache[url] = d;
        resolve(d.w > 0 ? d : null);
      };
      i.onerror = function () { resolve(null); };
      i.src = url;
    });
  }

  function cropped(img, d) {
    if (!d) return false;
    try {
      return getComputedStyle(img).objectFit === 'cover';
    } catch (e) {
      return false;
    }
  }

  function itemFor(img) {
    var d = dimsOf(img);
    var src = srcOf(img);
    return {
      src: src,
      width: d ? d.w : 0,
      height: d ? d.h : 0,
      alt: img.alt || '',
      element: img,
      msrc: d ? src : undefined,
      thumbCropped: cropped(img, d),
      saCaption: img.getAttribute('data-pswp-caption') || ''
    };
  }

  function splideCtx(img) {
    var s = window.splideMain;
    var live = !!(s && s.root && document.contains(s.root) && s.root.contains(img));
    return { splide: live ? s : null };
  }

  function registerCaption(pswp) {
    pswp.ui.registerElement({
      name: 'sa-caption',
      appendTo: 'root',
      tagName: 'div',
      className: 'pswp__sa-caption',
      onInit: function (el) {
        var update = function () {
          var text = (pswp.currSlide && pswp.currSlide.data && pswp.currSlide.data.saCaption) || '';
          el.textContent = text;
          el.hidden = !text;
        };
        pswp.on('change', update);
        update();
      }
    });
  }

  function registerFilmstrip(pswp) {
    var count = pswp.getNumItems();
    if (count < 2 || count > CFG.filmstripMax) return;

    pswp.ui.registerElement({
      name: 'sa-filmstrip',
      appendTo: 'root',
      tagName: 'div',
      className: 'pswp__sa-filmstrip',
      onInit: function (el) {
        if (pswp.element) pswp.element.classList.add('pswp--sa-strip');

        var inner = document.createElement('div');
        inner.className = 'pswp__sa-strip-inner';
        var buttons = [];

        for (var i = 0; i < count; i++) {
          var data = pswp.getItemData(i);
          var button = document.createElement('button');
          button.type = 'button';
          button.className = 'pswp__sa-thumb';
          button.setAttribute('aria-label', CFG.strings.goToImage.replace('{index}', String(i + 1)));

          var thumb = new Image();
          thumb.src = data.msrc || data.src;
          thumb.alt = '';
          thumb.loading = 'lazy';
          thumb.decoding = 'async';
          button.appendChild(thumb);

          button.addEventListener('click', (function (index) {
            return function () { pswp.goTo(index); };
          })(i));

          buttons.push(button);
          inner.appendChild(button);
        }

        el.appendChild(inner);

        var sync = function () {
          for (var i = 0; i < buttons.length; i++) {
            var on = i === pswp.currIndex;
            buttons[i].classList.toggle('is-active', on);
            buttons[i].setAttribute('aria-current', on ? 'true' : 'false');
          }
          var active = buttons[pswp.currIndex];
          if (!active) return;
          var strip = el.getBoundingClientRect();
          var rect = active.getBoundingClientRect();
          el.scrollLeft += (rect.left - strip.left) - (strip.width - rect.width) / 2;
        };

        pswp.on('change', sync);
        sync();
      }
    });
  }

  function patchDimensions(pswp, items) {
    items.forEach(function (item, index) {
      if (item.width) return;
      probe(item.src).then(function (d) {
        if (!d || !ctx || ctx.pswp !== pswp) return;
        item.width = d.w;
        item.height = d.h;
        item.msrc = item.src;
        item.thumbCropped = cropped(item.element, d);
        if (Math.abs(index - pswp.currIndex) <= 1) pswp.refreshSlideContent(index);
      });
    });
  }

  function build() {
    lb = new window.PhotoSwipeLightbox({
      pswpModule: window.PhotoSwipe,
      bgOpacity: 1,
      closeTitle: CFG.strings.close,
      zoomTitle: CFG.strings.zoom,
      arrowPrevTitle: CFG.strings.previous,
      arrowNextTitle: CFG.strings.next,
      errorMsg: CFG.strings.error
    });

    lb.addFilter('thumbEl', function (thumbEl) {
      if (!thumbEl) return thumbEl;
      var r = thumbEl.getBoundingClientRect();
      return r.width > 0 && r.height > 0 ? thumbEl : null;
    });

    lb.on('uiRegister', function () {
      var pswp = lb.pswp;
      if (!pswp) return;
      if (CFG.captions) registerCaption(pswp);
      if (CFG.filmstrip) registerFilmstrip(pswp);
    });

    lb.on('afterInit', function () {
      var pswp = lb.pswp;
      if (!pswp || !ctx) return;
      ctx.pswp = pswp;
      patchDimensions(pswp, ctx.items);
    });

    lb.on('change', function () {
      var pswp = lb.pswp;
      if (!pswp || !ctx || !ctx.splide) return;
      if (ctx.splide.index !== pswp.currIndex) ctx.splide.go(pswp.currIndex);
    });

    lb.on('destroy', function () {
      ctx = null;
    });

    lb.init();
  }

  var SaLightbox = {
    init: function (cfg) {
      CFG = cfg;
      injectCss();
      if (!lb) build();
    },

    isOpen: function () {
      return !!(lb && lb.pswp);
    },

    openFrom: function (img) {
      if (!lb || lb.pswp) return;

      var images = collect(img);
      var items = images.map(itemFor);
      var found = images.indexOf(img);
      var index = found < 0 ? 0 : found;

      var sc = splideCtx(img);
      if (sc.splide && typeof sc.splide.index === 'number' && sc.splide.index < items.length) {
        index = sc.splide.index;
      }

      ctx = { items: items, splide: sc.splide, pswp: null };

      var open = function () {
        if (!lb || lb.pswp) return;
        lb.loadAndOpen(index, items);
      };

      if (items[index].width) {
        open();
        return;
      }

      var settled = false;
      var done = function (d) {
        if (settled) return;
        settled = true;
        if (d) {
          items[index].width = d.w;
          items[index].height = d.h;
          items[index].msrc = items[index].src;
          items[index].thumbCropped = cropped(img, d);
        }
        open();
      };

      probe(items[index].src).then(done);
      setTimeout(function () { done(null); }, CFG.probeTimeout);
    }
  };

  window.SaLightbox = SaLightbox;
})();
