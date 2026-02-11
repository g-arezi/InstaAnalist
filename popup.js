const scanFollowersBtn = document.getElementById('scan-followers')
const scanFollowingBtn = document.getElementById('scan-following')
const compareBtn = document.getElementById('compare')
const clearBtn = document.getElementById('clear-highlights')
const statusText = document.getElementById('status-text')
const spinner = document.getElementById('spinner')
const listEl = document.getElementById('not-followers-list')

scanFollowersBtn.addEventListener('click', () => scan('followers'))
scanFollowingBtn.addEventListener('click', () => scan('following'))
compareBtn.addEventListener('click', compare)
clearBtn.addEventListener('click', clearHighlights)

function setLoading(loading, text) {
  spinner.hidden = !loading
  statusText.textContent = text || ''
}

function ensureSprite() {
  if (document.getElementById('insta-analist-sprite')) return Promise.resolve()
  return new Promise((resolve) => {
    try {
      const cacheKey = 'insta_analist_sprite'
      const cacheTsKey = 'insta_analist_sprite_ts'
      const cached = localStorage.getItem(cacheKey)
      const cachedTs = parseInt(localStorage.getItem(cacheTsKey) || '0', 10)
      const maxAge = 1000 * 60 * 60 * 24 * 7 // 7 dias
      const inject = (svg) => {
        const div = document.createElement('div')
        div.id = 'insta-analist-sprite'
        div.style.display = 'none'
        div.innerHTML = svg
        if (document.body.firstChild) document.body.insertBefore(div, document.body.firstChild)
        else document.body.appendChild(div)
      }

      if (cached && (Date.now() - cachedTs) < maxAge) {
        try { inject(cached) } catch (e) {}
        return resolve()
      }

      const url = chrome.runtime.getURL('icons/sprite.svg')
      fetch(url).then(r => r.text()).then(svg => {
        try {
          localStorage.setItem(cacheKey, svg)
          localStorage.setItem(cacheTsKey, String(Date.now()))
        } catch (e) {
          // ignore storage errors
        }
        try { inject(svg) } catch (e) {}
        resolve()
      }).catch(() => {
        // fetch falhou; injeta cache se existir
        if (cached) {
          try { inject(cached) } catch (e) {}
        }
        resolve()
      })
    } catch (e) {
      try {
        const cached = localStorage.getItem('insta_analist_sprite')
        if (cached) {
          const div = document.createElement('div')
          div.id = 'insta-analist-sprite'
          div.style.display = 'none'
          div.innerHTML = cached
          if (document.body.firstChild) document.body.insertBefore(div, document.body.firstChild)
          else document.body.appendChild(div)
        }
      } catch (ee) {}
      resolve()
    }
  })
}

function scan(kind) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0]
    if (!tab) return showResult('Nenhuma aba ativa encontrada.')
    sendMessageToTab(tab.id, { action: 'auto_scan', kind }).then(response => {
      if (!response || !response.usernames) return showResult('Nenhum usuário encontrado. Abra a janela de seguidores/seguidos e role até carregar.')
      const key = kind === 'followers' ? 'followers' : 'following'
      chrome.storage.local.set({ [key]: response.usernames }, () => {
        showResult(`Guardado ${response.usernames.length} usuários em '${key}'.`)
      })
    }).catch(err => showResult('Erro: ' + (err && err.message ? err.message : String(err))))
  })
}

function clearHighlights() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0]
    if (!tab) return
    sendMessageToTab(tab.id, { action: 'clear_highlights' }).catch(() => {})
  })
}

function compare() {
  chrome.storage.local.get(['followers', 'following'], (res) => {
    const followers = res.followers || []
    const following = res.following || []
    if (!followers.length || !following.length) return showResult('Por favor escaneie seguidores e seguindo antes de comparar.')
    const notFollowers = following.filter(u => !followers.includes(u))
    if (!notFollowers.length) return showResult('Todos que você segue te seguem de volta.')
    renderNotFollowers(notFollowers)
    // Envia mensagem para o content script para marcar os usuários na página
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs[0]
      if (!tab) return
      sendMessageToTab(tab.id, { action: 'highlight', usernames: notFollowers }).catch(err => {
        console.warn('Erro ao enviar highlight:', err && err.message ? err.message : err)
      })
    })
  })
}

function renderNotFollowers(list) {
  // ensure external sprite is injected before rendering icons
  ensureSprite().then(() => {
    listEl.innerHTML = ''
    const header = document.querySelector('.counts')
    header.textContent = `${list.length} não te seguem`
    list.forEach(u => {
      const li = document.createElement('li')
      li.className = 'list-item'
      const info = document.createElement('div')
      info.className = 'user-info'
      const name = document.createElement('div')
      name.className = 'username'
      name.textContent = u
      info.appendChild(name)
      const actions = document.createElement('div')
      actions.className = 'item-actions'

      const openBtn = document.createElement('button')
      openBtn.className = 'icon-btn'
      openBtn.title = 'Abrir perfil'
      openBtn.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-open"></use></svg>`
      openBtn.addEventListener('click', () => openProfile(u))

      const copyBtn = document.createElement('button')
      copyBtn.className = 'icon-btn'
      copyBtn.title = 'Copiar username'
      copyBtn.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-copy"></use></svg>`
      copyBtn.addEventListener('click', () => navigator.clipboard && navigator.clipboard.writeText(u))

      const highlightBtn = document.createElement('button')
      highlightBtn.className = 'icon-btn'
      highlightBtn.title = 'Marcar na página'
      highlightBtn.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-alert"></use></svg>`
      highlightBtn.addEventListener('click', () => {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          const tab = tabs[0]
          if (!tab) return
          sendMessageToTab(tab.id, { action: 'highlight', usernames: [u] }).catch(() => {})
        })
      })

      actions.appendChild(openBtn)
      actions.appendChild(copyBtn)
      actions.appendChild(highlightBtn)

      li.appendChild(info)
      li.appendChild(actions)
      listEl.appendChild(li)
    })
  })
}

function openProfile(username) {
  const url = `https://www.instagram.com/${username}/`
  chrome.tabs.create({ url })
}

function sendMessageToTab(tabId, message) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, message, (resp) => {
      if (!chrome.runtime.lastError) return resolve(resp)
      // se não houver receiving end, tente injetar o content script e reenviar
      const err = chrome.runtime.lastError
      if (!chrome.scripting) return reject(err)
      chrome.scripting.executeScript({ target: { tabId }, files: ['content_script.js'] }, () => {
        if (chrome.runtime.lastError) return reject(chrome.runtime.lastError)
        // reenvia
        chrome.tabs.sendMessage(tabId, message, (resp2) => {
          if (chrome.runtime.lastError) return reject(chrome.runtime.lastError)
          resolve(resp2)
        })
      })
    })
  })
}

function showResult(text) {
  const el = document.getElementById('result')
  el.innerHTML = typeof text === 'string' ? text.replace(/\n/g, '<br>') : text
}
