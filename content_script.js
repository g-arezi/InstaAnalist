// content_script.js
// Tenta extrair nomes de usuário visíveis na janela de diálogo de seguidores/seguidos.
// Limitações: o usuário precisa abrir o diálogo (followers/following) do seu perfil
// e rolar até carregar todos os itens antes de escanear.

function extractUsernamesFromDialog() {
  const dialogs = Array.from(document.querySelectorAll('div[role="dialog"]'))
  const usernames = new Set()
  dialogs.forEach(dialog => {
    // procura por links que se pareçam com perfis: href="/username/"
    const anchors = Array.from(dialog.querySelectorAll('a[href^="/"]'))
    anchors.forEach(a => {
      try {
        const href = a.getAttribute('href') || ''
        const match = href.match(/^\/([A-Za-z0-9._]+)/)
        if (match && match[1]) usernames.add(match[1])
      } catch (e) {
        // ignore
      }
    })
  })
  return Array.from(usernames)
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.action === 'scan') {
    const list = extractUsernamesFromDialog()
    sendResponse({ usernames: list })
    return
  }
  if (msg && msg.action === 'auto_scan') {
    // rola a dialog até o fim e então extrai usuários
    const dialog = document.querySelector('div[role="dialog"]')
    if (!dialog) {
      sendResponse({ usernames: [] })
      return
    }
    scrollDialogToEnd(dialog, 30, 100).then(() => {
      const list = extractUsernamesFromDialog()
      sendResponse({ usernames: list })
    }).catch(() => {
      const list = extractUsernamesFromDialog()
      sendResponse({ usernames: list })
    })
    return true // indicates we'll call sendResponse asynchronously
  }
  if (msg && msg.action === 'highlight' && Array.isArray(msg.usernames)) {
    highlightUsernames(msg.usernames)
    sendResponse({ ok: true })
    return
  }
  if (msg && msg.action === 'clear_highlights') {
    clearHighlights()
    sendResponse({ ok: true })
    return
  }
})

// Nota: content_script fica rodando nas páginas do Instagram; se algo precisar ser
// executado apenas quando solicitado, o popup envia mensagem para este script.

function injectStyles() {
  if (document.getElementById('insta-analist-styles')) return
  const style = document.createElement('style')
  style.id = 'insta-analist-styles'
  style.textContent = `
  .insta-analist-not-following { color: #c00 !important; }
  .insta-analist-not-following ._aap6 { color: #c00 !important; }
  .insta-analist-not-following { background: rgba(255,0,0,0.03) !important; }
  .insta-analist-badge { display:inline-block;margin-left:8px;padding:2px 6px;border-radius:10px;background:#c00;color:#fff;font-size:11px;line-height:1;cursor:default }
  .insta-analist-badge.ia-small { padding:1px 4px;font-size:10px }
  .insta-analist-badge::after { content: attr(data-tooltip); display:none; }
  .insta-analist-badge:hover::after {
    display:block; position:absolute; background:#111;color:#fff;padding:6px;border-radius:4px;font-size:12px;white-space:nowrap;transform:translateY(6px);z-index:9999
  }
  `
  document.head.appendChild(style)
}

function highlightUsernames(usernames) {
  injectStyles()
  const set = new Set(usernames)
  const dialogs = Array.from(document.querySelectorAll('div[role="dialog"]'))
  dialogs.forEach(dialog => {
    const anchors = Array.from(dialog.querySelectorAll('a[href^="/"]'))
    anchors.forEach(a => {
      try {
        const href = a.getAttribute('href') || ''
        const match = href.match(/^\/([A-Za-z0-9._]+)/)
        if (match && match[1] && set.has(match[1])) {
          // marca o elemento que representa a linha do usuário
          const row = a.closest('li') || a.closest('div') || a.parentElement
          if (row) row.classList.add('insta-analist-not-following')
          // escolha o link que contém o texto do username (evita o link do avatar à esquerda)
          let anchorForBadge = null
          try {
            anchorForBadge = row.querySelector(`a[href="/${match[1]}/"]`) || a
          } catch (e) {
            anchorForBadge = a
          }
          // adiciona um badge próximo ao link do usuário (evita duplicar)
          if (!anchorForBadge.dataset.instaAnalist) {
            anchorForBadge.dataset.instaAnalist = '1'
            const badge = document.createElement('span')
            badge.className = 'insta-analist-badge'
            badge.textContent = 'Não segue'
            badge.setAttribute('data-tooltip', `${match[1]} não segue você de volta`)
            // tornar badge pequena se o anchor for compacto
            try { if (anchorForBadge.textContent && anchorForBadge.textContent.trim().length > 18) badge.classList.add('ia-small') } catch(e){}
            // inserir depois do elemento de username
            anchorForBadge.parentNode && anchorForBadge.parentNode.insertBefore(badge, anchorForBadge.nextSibling)
          }
        }
      } catch (e) {
        // ignore
      }
    })
  })
}

function clearHighlights() {
  // remove classes/badges/styles
  const els = Array.from(document.querySelectorAll('.insta-analist-not-following'))
  els.forEach(e => e.classList.remove('insta-analist-not-following'))
  const badges = Array.from(document.querySelectorAll('.insta-analist-badge'))
  badges.forEach(b => b.remove())
  const style = document.getElementById('insta-analist-styles')
  if (style) style.remove()
  // remove dataset flags
  const anchors = Array.from(document.querySelectorAll('a[data-insta-analist]'))
  anchors.forEach(a => delete a.dataset.instaAnalist)
}

function clearHighlights() {
  const els = Array.from(document.querySelectorAll('.insta-analist-not-following'))
  els.forEach(e => e.classList.remove('insta-analist-not-following'))
  const style = document.getElementById('insta-analist-styles')
  if (style) style.remove()
}

function findScrollableElement(dialog) {
  // tenta encontrar elemento dentro do diálogo que tem overflow
  const candidates = Array.from(dialog.querySelectorAll('div, ul'))
  for (const el of candidates) {
    if (el.scrollHeight > el.clientHeight + 10) return el
  }
  // fallback para o próprio dialog
  return dialog
}

function scrollDialogToEnd(dialog, maxScrolls = 30, delay = 150) {
  return new Promise((resolve, reject) => {
    const el = findScrollableElement(dialog)
    let lastHeight = -1
    let attempts = 0
    function step() {
      const curHeight = el.scrollHeight
      el.scrollTo(0, curHeight)
      if (curHeight !== lastHeight) {
        lastHeight = curHeight
        attempts = 0
      } else {
        attempts++
      }
      if (attempts >= 3) return resolve()
      if (--maxScrolls <= 0) return resolve()
      setTimeout(step, delay)
    }
    step()
  })
}
