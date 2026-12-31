(function () {
  'use strict'

  const ReactLite = window.ReactLite
  const config = window.__pluginConfig
  window.__e2e = { downloads: [], errors: [] }
  window.addEventListener('error', function (event) {
    window.__e2e.errors.push(String((event.error && event.error.stack) || event.message || 'window error'))
  })
  window.addEventListener('unhandledrejection', function (event) {
    window.__e2e.errors.push(String((event.reason && event.reason.stack) || event.reason || 'unhandled rejection'))
  })

  const originalAnchorClick = HTMLAnchorElement.prototype.click
  HTMLAnchorElement.prototype.click = function () {
    if (this.download) {
      window.__e2e.downloads.push({ filename: this.download, href: this.href })
      return
    }
    return originalAnchorClick.call(this)
  }

  try {
    if (!config) throw new Error('client plugin did not register through __ModuleLoader__')
    const plugin = config.factory(function (name) {
      if (name === 'react') return ReactLite
      throw new Error('unexpected module request: ' + name)
    })
    const locales = {}
    const locale = {
      register: function (ns, dicts) { locales[ns] = dicts },
      bind: function (ns) {
        return function (key, vars) {
          let template = (locales[ns] && locales[ns].zh && locales[ns].zh[key]) || key
          if (vars) {
            template = template.replace(/\{(\w+)\}/g, function (_, name) {
              return vars[name] === undefined ? '' : String(vars[name])
            })
          }
          return template
        }
      },
    }
    let slotRender = null
    const ctx = {
      effect: function (fn) { fn() },
      locale: locale,
      slots: {
        inject: function (name, callback) { callback() },
        register: function (options, render) { slotRender = render },
      },
    }
    plugin.apply(ctx)
    if (typeof slotRender !== 'function') throw new Error('plugins.tab slot was not registered')
    const t = locale.bind('config-share')
    const root = document.getElementById('root')
    ReactLite.render(slotRender({ t: t }), root)
    window.__e2e.ready = true
  } catch (error) {
    window.__e2e.error = String((error && error.stack) || error)
    document.getElementById('root').textContent = 'HARNESS ERROR: ' + window.__e2e.error
  }
})()
