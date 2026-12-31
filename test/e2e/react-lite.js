/*
 * Tiny React-compatible renderer for the browser E2E harness.
 * It implements only the APIs client.js uses: createElement, Fragment,
 * Component, useState/useEffect/useMemo/useRef/useCallback and render.
 * It is intentionally test-only and is not shipped with the plugin.
 */
(function (global) {
  'use strict'

  const Fragment = 'Fragment'
  const SVG_NS = 'http://www.w3.org/2000/svg'
  const hooks = new Map()
  const classes = new Map()
  const typeIds = new WeakMap()
  let nextTypeId = 1
  let container = null
  let rootVNode = null
  let currentPath = null
  let hookIndex = 0
  let pendingEffects = []
  let renderedPaths = new Set()
  let scheduled = false

  function depsChanged(previous, next) {
    if (!previous || !next) return true
    if (previous.length !== next.length) return true
    for (let index = 0; index < next.length; index += 1) {
      if (!Object.is(previous[index], next[index])) return true
    }
    return false
  }

  function storeFor(path) {
    let store = hooks.get(path)
    if (!store) {
      store = { hooks: [] }
      hooks.set(path, store)
    }
    return store
  }

  function typeKey(type) {
    let id = typeIds.get(type)
    if (!id) {
      id = nextTypeId++
      typeIds.set(type, id)
    }
    return id
  }

  function scheduleRender() {
    if (scheduled) return
    scheduled = true
    Promise.resolve().then(function () {
      scheduled = false
      renderRoot()
    })
  }

  function useState(initial) {
    const path = currentPath
    const index = hookIndex++
    const store = storeFor(path)
    if (!(index in store.hooks)) store.hooks[index] = typeof initial === 'function' ? initial() : initial
    const setter = function (value) {
      const next = typeof value === 'function' ? value(store.hooks[index]) : value
      if (Object.is(next, store.hooks[index])) return
      store.hooks[index] = next
      scheduleRender()
    }
    return [store.hooks[index], setter]
  }

  function useEffect(effect, deps) {
    const path = currentPath
    const index = hookIndex++
    const store = storeFor(path)
    const previous = store.hooks[index]
    if (previous && deps && !depsChanged(previous.deps, deps)) return
    const entry = { deps: deps ? deps.slice() : undefined, cleanup: undefined }
    store.hooks[index] = entry
    pendingEffects.push(function () {
      if (!renderedPaths.has(path)) return
      if (typeof entry.cleanup === 'function') {
        try { entry.cleanup() } catch (error) { console.error(error) }
      }
      const cleanup = effect()
      entry.cleanup = typeof cleanup === 'function' ? cleanup : undefined
    })
  }

  function useMemo(factory, deps) {
    const path = currentPath
    const index = hookIndex++
    const store = storeFor(path)
    const previous = store.hooks[index]
    if (previous && deps && !depsChanged(previous.deps, deps)) return previous.value
    const value = factory()
    store.hooks[index] = { value: value, deps: deps ? deps.slice() : undefined }
    return value
  }

  function useRef(initial) {
    const path = currentPath
    const index = hookIndex++
    const store = storeFor(path)
    if (!(index in store.hooks)) store.hooks[index] = { current: initial }
    return store.hooks[index]
  }

  function useCallback(callback, deps) {
    return useMemo(function () { return callback }, deps)
  }

  function createElement(type, props) {
    const nextProps = props ? Object.assign({}, props) : {}
    const children = Array.prototype.slice.call(arguments, 2)
    if (children.length === 1) nextProps.children = children[0]
    else if (children.length > 1) nextProps.children = children
    return { type: type, props: nextProps, key: props && props.key != null ? String(props.key) : null }
  }

  class Component {
    constructor(props) {
      this.props = props || {}
      this.state = {}
    }
    setState(updater) {
      const partial = typeof updater === 'function' ? updater(this.state, this.props) : updater
      this.state = Object.assign({}, this.state, partial || {})
      scheduleRender()
    }
  }

  const ATTR_MAP = {
    className: 'class',
    htmlFor: 'for',
    tabIndex: 'tabindex',
    spellCheck: 'spellcheck',
    readOnly: 'readonly',
    maxLength: 'maxlength',
    autoComplete: 'autocomplete',
    autoFocus: 'autofocus',
    strokeWidth: 'stroke-width',
    strokeLinecap: 'stroke-linecap',
    strokeLinejoin: 'stroke-linejoin',
    strokeDasharray: 'stroke-dasharray',
    strokeDashoffset: 'stroke-dashoffset',
    fillRule: 'fill-rule',
    clipRule: 'clip-rule',
    vectorEffect: 'vector-effect',
  }

  function attributeName(name) {
    return ATTR_MAP[name] || name
  }

  function appendChildren(children, path, parent, svg) {
    if (Array.isArray(children)) {
      children.forEach(function (child, index) {
        const key = child && child.key != null ? '[k=' + child.key + ']' : '[' + index + ']'
        appendChildren(child, path + key, parent, svg)
      })
      return
    }
    if (children === null || children === undefined || children === false || children === true) return
    if (typeof children === 'string' || typeof children === 'number') {
      parent.appendChild(document.createTextNode(String(children)))
      return
    }
    renderNode(children, path, parent, svg)
  }

  function renderNode(vnode, path, parent, svg) {
    if (vnode === null || vnode === undefined || vnode === false || vnode === true) return
    if (Array.isArray(vnode)) {
      appendChildren(vnode, path, parent, svg)
      return
    }
    if (typeof vnode === 'string' || typeof vnode === 'number') {
      parent.appendChild(document.createTextNode(String(vnode)))
      return
    }
    const type = vnode.type
    const props = vnode.props || {}
    if (type === Fragment) {
      appendChildren(props.children, path + '[f]', parent, svg)
      return
    }
    if (typeof type === 'function') {
      const componentPath = path + '@' + typeKey(type)
      renderedPaths.add(componentPath)
      if (type.prototype && type.prototype.render) {
        let instance = classes.get(componentPath)
        if (!instance) {
          instance = new type(props)
          classes.set(componentPath, instance)
        }
        instance.props = props
        const output = instance.render()
        renderNode(output, componentPath + '[c]', parent, svg)
        return
      }
      const previousPath = currentPath
      const previousIndex = hookIndex
      currentPath = componentPath
      hookIndex = 0
      let output
      try {
        output = type(props)
      } finally {
        currentPath = previousPath
        hookIndex = previousIndex
      }
      renderNode(output, componentPath + '[c]', parent, svg)
      return
    }
    if (typeof type !== 'string') return
    const isSvg = svg || type === 'svg'
    const element = isSvg ? document.createElementNS(SVG_NS, type) : document.createElement(type)
    for (const name of Object.keys(props)) {
      const value = props[name]
      if (name === 'children' || name === 'key' || name === 'ref' || name.startsWith('on')) continue
      if (name === 'style') {
        if (typeof value === 'string') {
          element.style.cssText = value
        } else if (value && typeof value === 'object') {
          for (const key of Object.keys(value)) {
            const styleValue = value[key]
            if (styleValue === null || styleValue === undefined) continue
            element.style[key] = typeof styleValue === 'number' ? styleValue + 'px' : String(styleValue)
          }
        }
        continue
      }
      if (name === 'dangerouslySetInnerHTML') {
        if (value && typeof value.__html === 'string') element.innerHTML = value.__html
        continue
      }
      if (name === 'value') {
        if (type === 'input' || type === 'textarea' || type === 'select') element.value = value === null || value === undefined ? '' : String(value)
        continue
      }
      if (name === 'checked') {
        if (type === 'input') element.checked = Boolean(value)
        continue
      }
      if (name === 'disabled') {
        if (value) {
          element.disabled = true
          element.setAttribute('disabled', '')
        }
        continue
      }
      if (name === 'className') {
        if (value !== null && value !== undefined) element.setAttribute('class', String(value))
        continue
      }
      if (typeof value === 'function') continue
      if (value === null || value === undefined || value === false) continue
      const attr = attributeName(name)
      try {
        if (value === true) element.setAttribute(attr, '')
        else element.setAttribute(attr, String(value))
      } catch (error) {
        // Ignore attributes the browser rejects in this test renderer.
      }
    }
    if (props.ref && typeof props.ref === 'object') props.ref.current = element
    if (typeof props.onClick === 'function') element.addEventListener('click', function (event) { props.onClick(event) })
    if (typeof props.onKeyDown === 'function') element.addEventListener('keydown', function (event) { props.onKeyDown(event) })
    if (typeof props.onChange === 'function') {
      const tag = type.toLowerCase()
      const eventName = (tag === 'input' && (props.type === 'checkbox' || props.type === 'radio' || props.type === 'file')) ? 'change' : (tag === 'input' || tag === 'textarea' || tag === 'select') ? 'input' : 'change'
      element.addEventListener(eventName, function (event) { props.onChange(event) })
    }
    appendChildren(props.children, path + '[d]', element, isSvg)
    parent.appendChild(element)
  }

  function renderRoot() {
    if (!container || !rootVNode) return
    renderedPaths = new Set()
    pendingEffects = []
    container.textContent = ''
    renderNode(rootVNode, 'root', container, false)
    for (const [path, store] of Array.from(hooks.entries())) {
      if (renderedPaths.has(path)) continue
      for (const entry of store.hooks) {
        if (entry && typeof entry.cleanup === 'function') {
          try { entry.cleanup() } catch (error) { console.error(error) }
        }
      }
      hooks.delete(path)
    }
    for (const path of Array.from(classes.keys())) {
      if (!renderedPaths.has(path)) classes.delete(path)
    }
    const effects = pendingEffects
    pendingEffects = []
    if (effects.length > 0) {
      setTimeout(function () {
        for (const effect of effects) {
          try { effect() } catch (error) { console.error(error) }
        }
      }, 0)
    }
  }

  function render(vnode, target) {
    rootVNode = vnode
    container = target
    renderRoot()
  }

  global.ReactLite = {
    Fragment: Fragment,
    Component: Component,
    createElement: createElement,
    useState: useState,
    useEffect: useEffect,
    useMemo: useMemo,
    useRef: useRef,
    useCallback: useCallback,
    render: render,
  }
})(window)
