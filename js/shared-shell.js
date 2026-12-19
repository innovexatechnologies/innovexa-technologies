(function () {
  'use strict';

  if (window.top !== window.self || document.getElementById('shared-shell-host')) return;

  document.querySelectorAll('body > header.site-header, body > footer.site-footer').forEach(function (element) {
    element.remove();
  });

  var host = document.createElement('div');
  host.id = 'shared-shell-host';
  host.setAttribute('aria-live', 'polite');
  host.setAttribute('data-theme', document.documentElement.getAttribute('data-theme') || 'dark');
  host.style.position = 'sticky';
  host.style.top = '0';
  host.style.zIndex = '1000';
  document.body.insertBefore(host, document.body.firstChild);

  var footerHost = document.createElement('div');
  footerHost.id = 'shared-shell-footer-host';
  footerHost.setAttribute('aria-live', 'polite');
  footerHost.setAttribute('data-theme', document.documentElement.getAttribute('data-theme') || 'dark');
  document.body.appendChild(footerHost);

  var shadow = host.attachShadow({ mode: 'open' });
  var footerShadow = footerHost.attachShadow({ mode: 'open' });
  var baseUrl = new URL('index.html', document.baseURI);

  fetch(baseUrl.href)
    .then(function (response) {
      if (!response.ok) throw new Error('Unable to load the shared site shell.');
      return response.text();
    })
    .then(function (html) {
      var documentParser = new DOMParser();
      var master = documentParser.parseFromString(html, 'text/html');
      var masterStyle = master.querySelector('style');
      var header = master.querySelector('body > header');
      var footer = master.querySelector('body > footer');
      if (!header || !footer) throw new Error('The master header or footer is missing from index.html.');

      var style = document.createElement('style');
      if (masterStyle) {
        style.textContent = masterStyle.textContent
          .replace(/:root\s*\{/g, ':host{')
          .replace(/body\s*\{/g, ':host{')
          .replace(/html\[data-theme="light"\]/g, ':host([data-theme="light"])')
          .replace(/html\[data-theme="dark"\]/g, ':host([data-theme="dark"])');
      }
      shadow.appendChild(style.cloneNode(true));
      footerShadow.appendChild(style);

      var responsiveLink = document.createElement('link');
      responsiveLink.rel = 'stylesheet';
      responsiveLink.href = new URL('css/responsive.css', document.baseURI).href;
      shadow.appendChild(responsiveLink.cloneNode(true));
      footerShadow.appendChild(responsiveLink);

      shadow.appendChild(header.cloneNode(true));
      footerShadow.appendChild(footer.cloneNode(true));

      footerShadow.querySelectorAll('.footer-social a[aria-label="Facebook"], .footer-social a[aria-label="Instagram"], .footer-social a[aria-label="LinkedIn"], .footer-social a[aria-label="Twitter / X"], .footer-social a[aria-label="TikTok"], .footer-social a[aria-label="WhatsApp"]').forEach(function (link) {
        link.target = '_blank';
        link.rel = 'noopener';
      });

      shadow.querySelectorAll('a[href]').forEach(function (link) {
        var href = link.getAttribute('href');
        if (href && href.charAt(0) === '#') {
          link.setAttribute('href', 'index.html' + href);
        }
      });

      var nav = shadow.querySelector('#mainNav');
      var toggle = shadow.querySelector('#menuToggle');
      function closeDropdowns(exceptDropdown) {
        if (!nav) return;
        nav.querySelectorAll('.nav-dropdown').forEach(function (dd) {
          if (exceptDropdown && dd === exceptDropdown) return;
          dd.classList.remove('open');
          var btn = dd.querySelector('.nav-dropdown-toggle');
          if (btn) btn.setAttribute('aria-expanded', 'false');
        });
      }

      if (nav) {
        nav.querySelectorAll('.nav-dropdown').forEach(function (dd) {
          var btn = dd.querySelector('.nav-dropdown-toggle');
          if (!btn) return;
          btn.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            var willOpen = !dd.classList.contains('open');
            closeDropdowns(dd);
            dd.classList.toggle('open', willOpen);
            btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
          });
        });

        document.addEventListener('click', function (e) {
          if (!host.contains(e.target)) closeDropdowns();
        });

        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape') closeDropdowns();
        });
      }

      if (nav && toggle) {
        toggle.addEventListener('click', function () {
          var isOpen = nav.classList.toggle('open');
          toggle.classList.toggle('active', isOpen);
          toggle.classList.toggle('open', isOpen);
          toggle.classList.toggle('is-open', isOpen);
          toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
          if (!isOpen) closeDropdowns();
        });
        nav.querySelectorAll('a').forEach(function (link) {
          link.addEventListener('click', function () {
            toggle.classList.remove('active');
            toggle.classList.remove('open');
            toggle.classList.remove('is-open');
            toggle.setAttribute('aria-expanded', 'false');
            nav.classList.remove('open');
            closeDropdowns();
          });
        });
        document.addEventListener('click', function (e) {
          if (nav.classList.contains('open') && !host.contains(e.target)) {
            toggle.classList.remove('active');
            toggle.classList.remove('open');
            toggle.classList.remove('is-open');
            toggle.setAttribute('aria-expanded', 'false');
            nav.classList.remove('open');
            closeDropdowns();
          }
        });
      }

      function normalizePageSlug(rawPath) {
        var cleaned = String(rawPath || '').split(/[?#]/)[0].replace(/\/+$/, '');
        var segment = cleaned.split('/').pop() || '';
        segment = segment.replace(/\.html?$/i, '');
        return segment === '' ? 'index' : segment.toLowerCase();
      }

      var currentSlug = normalizePageSlug(window.location.pathname);
      shadow.querySelectorAll('.main-nav a[href]').forEach(function (link) {
        var rawHref = link.getAttribute('href');
        if (!rawHref || rawHref.charAt(0) === '#') return;
        if (normalizePageSlug(rawHref) === currentSlug) {
          link.classList.add('active');
          link.setAttribute('aria-current', 'page');
          var parentDropdown = link.closest('.nav-dropdown');
          if (parentDropdown) {
            var parentLink = parentDropdown.querySelector('.nav-dropdown-link');
            if (parentLink) parentLink.classList.add('active');
            var parentToggle = parentDropdown.querySelector('.nav-dropdown-toggle');
            if (parentToggle) parentToggle.classList.add('active');
          }
        }
      });

      var themeToggleBtn = shadow.querySelector('#themeToggle');
      if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', function (e) {
          e.preventDefault();
          if (window.InnovexaTheme && typeof window.InnovexaTheme.toggle === 'function') {
            window.InnovexaTheme.toggle();
          }
        });
      }

      if (window.InnovexaTheme && typeof window.InnovexaTheme.sync === 'function') {
        window.InnovexaTheme.sync();
      }

      window.dispatchEvent(new CustomEvent('shared-shell-ready'));
    })
    .catch(function (error) {
      host.remove();
      footerHost.remove();
      console.error(error);
    });
})();
