/**
 * Логика админского раздела чатов.
 */

document.addEventListener('DOMContentLoaded', () => {
  const chatList = document.getElementById('chatList');
  const chatListMeta = document.getElementById('chatListMeta');
  const threadTitle = document.getElementById('threadTitle');
  const threadMeta = document.getElementById('threadMeta');
  const messagesBox = document.getElementById('messagesBox');
  const chatShell = document.getElementById('chatAdminShell');
  const chatThread = document.getElementById('chatThread');
  const replyForm = document.getElementById('replyForm');
  const replyInput = document.getElementById('replyInput');
  const replyBtn = document.getElementById('replyBtn');
  const attachBtn = document.getElementById('adminChatAttachBtn');
  const fileInput = document.getElementById('adminChatFileInput');
  const chatDateFilter = document.getElementById('chatDateFilter');
  const chatNameFilter = document.getElementById('chatNameFilter');
  const clearChatFilterBtn = document.getElementById('clearChatFilterBtn');

  if (chatDateFilter && clearChatFilterBtn) {
    const applyFilters = () => {
      clearChatFilterBtn.style.display = (chatDateFilter.value || (chatNameFilter && chatNameFilter.value.trim())) ? 'block' : 'none';
      renderConversationList();
    };
    chatDateFilter.addEventListener('change', applyFilters);
    if (chatNameFilter) chatNameFilter.addEventListener('input', applyFilters);

    clearChatFilterBtn.addEventListener('click', () => {
      chatDateFilter.value = '';
      if (chatNameFilter) chatNameFilter.value = '';
      clearChatFilterBtn.style.display = 'none';
      renderConversationList();
    });
  }

  let conversations = [];
  let showArchivedDates = false;
  const VISIBLE_RECENT_DATES = 3;
  const isMobileChat = () => window.matchMedia('(max-width: 760px)').matches;
  let lastMobileMode = isMobileChat();

  function closeMobileThread() {
    if (chatThread && chatShell && chatThread.parentElement !== chatShell) chatShell.appendChild(chatThread);
    if (chatThread) chatThread.classList.remove('is-mobile-open');
    document.body.classList.remove('mobile-chat-focused');
  }

  function placeMobileThread() {
    if (!chatThread || !chatList || !selectedToken || !isMobileChat()) {
      document.body.classList.remove('mobile-chat-focused');
      return;
    }
    const activeItem = chatList.querySelector('.conversation-item.active');
    if (!activeItem) {
      document.body.classList.remove('mobile-chat-focused');
      return;
    }
    activeItem.insertAdjacentElement('afterend', chatThread);
    chatThread.classList.add('is-mobile-open');
    document.body.classList.add('mobile-chat-focused');
  }
  let selectedToken = null;

  function formatDate(value) {
    if (!value) return '';
    return new Date(value).toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function parseAttachment(message) {
    const raw = String(message || '');
    const variants = [
      raw,
      raw
        .replace(/&quot;/g, '"')
        .replace(/&#34;/g, '"')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
    ];

    for (const value of variants) {
      try {
        const parsed = JSON.parse(value);
        if (parsed && parsed.kind === 'attachment' && parsed.url) return parsed;
      } catch (e) {}
    }

    return null;
  }

  function attachmentLabel(attachment) {
    if (!attachment) return '';
    if (attachment.mediaType === 'image') return 'Фото: ' + (attachment.name || 'изображение');
    if (attachment.mediaType === 'video') return 'Видео: ' + (attachment.name || 'видео');
    if (attachment.mediaType === 'audio') return 'Аудио: ' + (attachment.name || 'аудио');
    return attachment.name || 'Вложение';
  }

  function messagePreview(message) {
    const attachment = parseAttachment(message || '');
    return attachment ? attachmentLabel(attachment) : (message || '');
  }

  function clearNode(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function setEmpty(node, text) {
    node.innerHTML = '<div class="empty-state">' + text + '</div>';
  }

  function renderConversationList() {
    closeMobileThread();
    clearNode(chatList);

    let filtered = conversations;
    if (chatDateFilter && chatDateFilter.value) {
      const filterDateStr = new Date(chatDateFilter.value).toDateString();
      filtered = filtered.filter(c => new Date(c.last_at).toDateString() === filterDateStr);
    }
    const nameQ = (document.getElementById('chatNameFilter') ? document.getElementById('chatNameFilter').value.trim().toLowerCase() : '');
    if (nameQ) {
      filtered = filtered.filter(c => (c.title || '').toLowerCase().includes(nameQ));
    }

    chatListMeta.textContent = filtered.length
      ? filtered.length + ' диалогов'
      : 'Нет диалогов';

    if (filtered.length === 0) {
      setEmpty(chatList, conversations.length > 0 ? 'За выбранную дату нет чатов' : 'Пока нет сообщений из виджета');
      return;
    }

    const groups = {};
    filtered.forEach((item) => {
      const dateKey = formatDate(item.last_at).split(',')[0];
      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(item);
    });

    const dateKeys = Object.keys(groups).sort((a, b) => {
      const pA = a.split('.');
      const pB = b.split('.');
      return new Date(pB[2], pB[1] - 1, pB[0]) - new Date(pA[2], pA[1] - 1, pA[0]);
    });

    const hasActiveFilter = Boolean((chatDateFilter && chatDateFilter.value) || nameQ);
    const activeDateKey = selectedToken
      ? dateKeys.find((dk) => groups[dk].some((item) => item.token === selectedToken))
      : null;

    if (selectedToken && activeDateKey && isMobileChat()) {
      const activeBar = document.createElement('div');
      activeBar.className = 'mobile-active-chat-bar';

      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'mobile-back-to-list-btn';
      backBtn.innerHTML = '← Все диалоги';
      backBtn.addEventListener('click', () => {
        selectedToken = null;
        closeMobileThread();
        renderConversationList();
      });

      const datePill = document.createElement('span');
      datePill.className = 'mobile-active-date-pill';
      datePill.textContent = 'Дата: ' + activeDateKey;

      activeBar.appendChild(backBtn);
      activeBar.appendChild(datePill);
      chatList.appendChild(activeBar);
    }

    const visibleDateKeys = (showArchivedDates || hasActiveFilter)
      ? dateKeys
      : dateKeys.filter((dk, idx) => idx < VISIBLE_RECENT_DATES || dk === activeDateKey);
    const hiddenDatesCount = dateKeys.length - visibleDateKeys.length;

    visibleDateKeys.forEach((dateKey, index) => {
      const groupDiv = document.createElement('div');
      const hasActive = groups[dateKey].some(item => item.token === selectedToken);
      groupDiv.className = 'chat-date-group' + (hasActive ? ' has-active-chat' : '');
      
      const headerBtn = document.createElement('button');
      headerBtn.className = 'chat-date-group-header';
      headerBtn.type = 'button';
      const unreadInGroup = groups[dateKey].reduce((sum, item) => sum + (item.unread_count > 0 ? 1 : 0), 0);
      const unreadBadge = unreadInGroup > 0 ? `<span class="unread-pill" style="margin-left: 8px;">${unreadInGroup}</span>` : '';
      headerBtn.innerHTML = `<div style="display:flex;align-items:center;"><span>${dateKey}</span>${unreadBadge}</div> <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="chevron"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
      
      const bodyDiv = document.createElement('div');
      bodyDiv.className = 'chat-date-group-body';
      
      // Open the first group by default, or open if it contains the selectedToken
      if (hasActive || (index === 0 && !selectedToken)) {
        headerBtn.classList.add('open');
        bodyDiv.style.display = 'block';
      } else {
        bodyDiv.style.display = 'none';
      }

      headerBtn.addEventListener('click', () => {
        const isClosed = bodyDiv.style.display === 'none';
        document.querySelectorAll('.chat-date-group-body').forEach(b => b.style.display = 'none');
        document.querySelectorAll('.chat-date-group-header').forEach(h => h.classList.remove('open'));
        if (isClosed) {
          bodyDiv.style.display = 'block';
          headerBtn.classList.add('open');
        }
      });

      groups[dateKey].forEach((item) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'conversation-item' + (item.token === selectedToken ? ' active' : '');

        const title = document.createElement('div');
        title.className = 'conversation-title';

        const name = document.createElement('span');
        name.textContent = item.title;
        title.appendChild(name);

        if (item.unread_count > 0) {
          const unread = document.createElement('span');
          unread.className = 'unread-pill';
          unread.textContent = item.unread_count;
          title.appendChild(unread);
        }

        const subtitle = document.createElement('div');
        subtitle.className = 'conversation-token';
        subtitle.textContent = item.token_id;
        subtitle.style.fontSize = '12px';
        subtitle.style.color = '#8e8e8e';
        subtitle.style.marginBottom = '4px';

        const last = document.createElement('div');
        last.className = 'conversation-last';
        last.textContent = (item.last_sender === 'admin' ? 'Вы: ' : '') + messagePreview(item.last_message || '');

        const date = document.createElement('div');
        date.className = 'conversation-last';
        date.textContent = formatDate(item.last_at).split(', ')[1];

        button.appendChild(title);
        button.appendChild(subtitle);
        button.appendChild(last);
        button.appendChild(date);
        button.addEventListener('click', () => {
          if (isMobileChat() && selectedToken === item.token && chatThread.classList.contains('is-mobile-open')) {
            selectedToken = null;
            closeMobileThread();
            renderConversationList();
            return;
          }
          selectConversation(item.token);
        });

        bodyDiv.appendChild(button);
      });

      groupDiv.appendChild(headerBtn);
      groupDiv.appendChild(bodyDiv);
      chatList.appendChild(groupDiv);
    });

    if (!hasActiveFilter && dateKeys.length > VISIBLE_RECENT_DATES) {
      const archiveBtn = document.createElement('button');
      archiveBtn.type = 'button';
      archiveBtn.className = 'chat-archive-toggle';
      archiveBtn.textContent = showArchivedDates
        ? 'Скрыть старые даты'
        : `Архив по датам (ещё ${hiddenDatesCount})`;
      archiveBtn.addEventListener('click', () => {
        showArchivedDates = !showArchivedDates;
        renderConversationList();
      });
      chatList.appendChild(archiveBtn);
    }

    placeMobileThread();
  }

  function formatMessageTime(value) {
    if (!value) return '';
    return new Date(value).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  }

  function getMessageDateString(value) {
    if (!value) return '';
    const d = new Date(value);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Сегодня';
    if (d.toDateString() === yesterday.toDateString()) return 'Вчера';
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: d.getFullYear() !== today.getFullYear() ? 'numeric' : undefined });
  }

  function renderMessages(messages) {
    clearNode(messagesBox);

    if (!messages || messages.length === 0) {
      setEmpty(messagesBox, 'В этом диалоге пока нет сообщений');
      return;
    }

    let lastDateStr = null;

    messages.forEach((msg) => {
      const dateStr = getMessageDateString(msg.created_at);
      if (dateStr !== lastDateStr) {
        const dateDivider = document.createElement('div');
        dateDivider.className = 'chat-date-divider';
        dateDivider.innerHTML = `<span>${dateStr}</span>`;
        messagesBox.appendChild(dateDivider);
        lastDateStr = dateStr;
      }

      const row = document.createElement('div');
      row.className = 'message-row ' + (msg.sender_type === 'admin' ? 'admin' : 'guest');

      const bubble = document.createElement('div');
      bubble.className = 'message-bubble';

      const attachment = parseAttachment(msg.message || '');
      let safeAttachmentUrl = null;
      if (attachment) {
        try {
          const parsedUrl = new URL(String(attachment.url || ''), window.location.origin);
          if (['http:', 'https:'].includes(parsedUrl.protocol)) safeAttachmentUrl = parsedUrl.href;
        } catch (_error) {}
      }
      if (attachment && safeAttachmentUrl) {
        const wrap = document.createElement('div');
        wrap.className = 'message-attachment';

        let media;
        if (attachment.mediaType === 'image') {
          media = document.createElement('img');
          media.src = safeAttachmentUrl;
          media.alt = attachment.name || 'Изображение';
        } else if (attachment.mediaType === 'video') {
          media = document.createElement('video');
          media.src = safeAttachmentUrl;
          media.controls = true;
          media.playsInline = true;
        } else if (attachment.mediaType === 'audio') {
          media = document.createElement('audio');
          media.src = safeAttachmentUrl;
          media.controls = true;
        }

        if (media) wrap.appendChild(media);

        const link = document.createElement('a');
        link.href = safeAttachmentUrl;
        link.target = '_blank';
        link.rel = 'noopener';
        link.textContent = attachment.name || 'Открыть файл';
        wrap.appendChild(link);
        bubble.appendChild(wrap);
      } else {
        const text = document.createElement('div');
        text.textContent = msg.message || '';
        bubble.appendChild(text);
      }

      const meta = document.createElement('div');
      meta.className = 'message-meta';
      meta.textContent = (msg.sender_type === 'admin' ? 'Вы · ' : '') + formatMessageTime(msg.created_at);

      bubble.appendChild(meta);
      row.appendChild(bubble);
      messagesBox.appendChild(row);
    });

    messagesBox.scrollTop = messagesBox.scrollHeight;
  }

  async function loadConversations() {
    try {
      const res = await fetch('/api/admin/chats');
      const json = await res.json();
      if (!json.success) throw new Error(json.error);

      conversations = json.data || [];
      renderConversationList();

      const urlParams = new URLSearchParams(window.location.search);
      const forceOpen = urlParams.get('demoMode') === '1' || !isMobileChat();
      if (!selectedToken && conversations.length > 0 && forceOpen) {
        await selectConversation(conversations[0].token);
      }
    } catch (err) {
      console.error(err);
      setEmpty(chatList, 'Ошибка загрузки чатов');
      if (window.showToast) window.showToast('Ошибка загрузки чатов', 'error');
    }
  }

  async function selectConversation(token) {
    selectedToken = token;
    const current = conversations.find((item) => item.token === token);

    if (current) {
      threadTitle.textContent = current.title || 'Диалог';
      const tokenLabel = document.createElement('span');
      tokenLabel.style.cssText = 'font-size:14px;color:#8e8e8e;font-weight:normal;margin-left:8px;';
      tokenLabel.textContent = current.token_id || '';
      threadTitle.appendChild(tokenLabel);
      threadMeta.textContent = 'Последнее сообщение: ' + formatDate(current.last_at);
    } else {
      threadTitle.textContent = 'Диалог';
      threadMeta.textContent = 'История сообщений';
    }
    
    replyInput.disabled = false;
    replyBtn.disabled = false;
    if (attachBtn) attachBtn.disabled = false;

    renderConversationList();
    placeMobileThread();
    setEmpty(messagesBox, 'Загрузка сообщений...');

    try {
      const res = await fetch('/api/admin/chats/' + encodeURIComponent(token) + '/messages');
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      renderMessages(json.data || []);
      await loadConversations();
    } catch (err) {
      console.error(err);
      setEmpty(messagesBox, 'Ошибка загрузки сообщений');
      if (window.showToast) window.showToast('Ошибка загрузки сообщений', 'error');
    }
  }


  async function sendAttachment(file) {
    if (!selectedToken || !file) return;

    const allowed = ['image/', 'video/', 'audio/'];
    let isAllowed = allowed.some((prefix) => file.type && file.type.startsWith(prefix));
    if (!isAllowed && file.name) {
      const ext = file.name.split('.').pop().toLowerCase();
      if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'mp4', 'mov', 'webm', 'ogg', 'mp3', 'm4a', 'wav', 'heic', 'heif'].includes(ext)) {
        isAllowed = true;
      }
    }

    if (!isAllowed) {
      if (window.showToast) window.showToast('Можно отправить только фото, видео или аудио', 'error');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    if (attachBtn) attachBtn.disabled = true;

    try {
      const res = await fetch('/api/admin/chats/' + encodeURIComponent(selectedToken) + '/upload', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Ошибка загрузки');
      await selectConversation(selectedToken);
      if (window.showToast) window.showToast('Файл отправлен', 'success');
    } catch (err) {
      console.error(err);
      if (window.showToast) window.showToast(err.message || 'Ошибка загрузки файла', 'error');
    } finally {
      if (attachBtn) attachBtn.disabled = false;
    }
  }

  if (replyInput) {
    const syncTextareaHeight = () => {
      replyInput.style.height = '42px';
      const nextHeight = Math.min(112, Math.max(42, replyInput.scrollHeight));
      replyInput.style.height = nextHeight + 'px';
    };
    replyInput.addEventListener('input', syncTextareaHeight);
  }

  replyForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!selectedToken) return;

    const text = replyInput.value.trim();
    if (!text) return;

    replyBtn.disabled = true;
    replyBtn.textContent = 'Отправка...';

    try {
      const res = await fetch('/api/admin/chats/' + encodeURIComponent(selectedToken) + '/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);

      replyInput.value = '';
      replyInput.style.height = '42px';
      await selectConversation(selectedToken);
      if (window.showToast) window.showToast('Сообщение отправлено', 'success');
    } catch (err) {
      console.error(err);
      if (window.showToast) window.showToast('Ошибка отправки сообщения', 'error');
    } finally {
      replyBtn.disabled = false;
      replyBtn.textContent = 'Отправить';
    }
  });


  if (attachBtn && fileInput) {
    attachBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      await sendAttachment(file);
    });
  }

  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      if (!confirm('Выйти из панели управления?')) return;
      try {
        await fetch('/api/admin/logout', { method: 'POST' });
        window.location.href = '/admin/login';
      } catch (err) {
        console.error('Logout error:', err);
      }
    });
  }

  loadConversations();

  window.addEventListener('resize', () => {
    const mobileNow = isMobileChat();
    if (mobileNow === lastMobileMode) return;
    lastMobileMode = mobileNow;

    if (!mobileNow) {
      closeMobileThread();
      if (chatThread && chatShell) chatShell.appendChild(chatThread);
    } else {
      renderConversationList();
    }
  });

  // Автообновление с умеренной частотой, чтобы не упираться в лимиты API.
  let pollingActive = true;

  async function pollForUpdates() {
    if (!pollingActive) return;
    try {
      const res = await fetch('/api/admin/chats');
      const json = await res.json();
      if (!json.success) return;

      const newConversations = json.data || [];

      const newHash = JSON.stringify(newConversations.map(c => [c.token, c.total_messages, c.unread_count, c.last_at]));
      const oldHash = JSON.stringify(conversations.map(c => [c.token, c.total_messages, c.unread_count, c.last_at]));

      // Если есть изменения — обновляем список чатов
      if (newHash !== oldHash) {
        conversations = newConversations;
        const isTyping = document.activeElement === replyInput;
        if (!(isMobileChat() && isTyping)) {
          renderConversationList();
        }

        // Если открыт конкретный диалог и в нём появились новые сообщения — обновляем его
        if (selectedToken) {
          // Перезагружаем сообщения текущего диалога
          const msgRes = await fetch('/api/admin/chats/' + encodeURIComponent(selectedToken) + '/messages');
          const msgJson = await msgRes.json();
          if (msgJson.success) {
            renderMessages(msgJson.data || []);
          }
        }

        // Звуковое/визуальное уведомление о новых сообщениях
        const totalUnread = newConversations.reduce((sum, c) => sum + c.unread_count, 0);
        if (totalUnread > 0 && document.hidden) {
          document.title = '(' + totalUnread + ') Чаты | Платформа для аренды';
        }
      }
    } catch (err) {
      // Игнорируем ошибки при polling
    }
  }

  setInterval(pollForUpdates, 15000);

  // Восстанавливаем заголовок при возвращении на вкладку
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      document.title = 'Чаты | Платформа для аренды';
    }
  });
});
