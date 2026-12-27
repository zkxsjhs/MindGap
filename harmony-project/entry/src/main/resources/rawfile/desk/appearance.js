// 在页面渲染前套用将要进入的用户保存的外观，避免深色模式下闪白
try {
  var id = sessionStorage.getItem('mindgap:session')
  if (id === null) {
    var users = (JSON.parse(localStorage.getItem('mindgap:users') || '{}').data || {}).users || []
    if (users.length === 1 && !users[0].lock) id = users[0].id
  }
  var key = id ? 'mindgap:u:' + id + ':settings' : 'mindgap:settings'
  var saved = JSON.parse(localStorage.getItem(key) || '{}')
  var theme = (saved.data || saved).theme || 'system'
  var dark =
    theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
} catch (e) {}
