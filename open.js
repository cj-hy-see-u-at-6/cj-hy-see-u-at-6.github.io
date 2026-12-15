(async () => {
  if (new URLSearchParams(location.search).get('view') === 'map') {
    location.replace('https://map.kakao.com/link/search/' + encodeURIComponent('세빛섬 플로팅아일랜드'));
    return;
  }
  window.addEventListener('hashchange', () => location.reload(), {once:true});
  const notice = document.querySelector('[role="status"]');
  const fragment = new URLSearchParams(location.hash.slice(1)).get('k');
  if (!fragment) return;
  if (!/^[A-Za-z0-9_-]{43}$/.test(fragment)) {
    notice.textContent = '초대 링크를 끝까지 복사해 다시 열어 주세요.';
    return;
  }
  const cover = document.querySelector('#cover');
  const heading = cover.querySelector('h1');
  cover.classList.add('opening');
  heading.textContent = '저희, 결혼합니다.';
  notice.textContent = '잠시 후 청첩장이 펼쳐져요.';
  try {
    const bytes = Uint8Array.from(atob(fragment.replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['decrypt']);
    async function decrypt(file) {
      const response = await fetch(file);
      if (!response.ok) throw new Error('load');
      const box = new Uint8Array(await response.arrayBuffer());
      return crypto.subtle.decrypt({name:'AES-GCM', iv:box.subarray(0,12)}, key, box.subarray(12));
    }
    const page = JSON.parse(new TextDecoder().decode(await decrypt('invite.bin')));
    const pending = new Map();
    function imageUrl(file) {
      if (!pending.has(file)) {
        const result = decrypt(file).then(raw => URL.createObjectURL(new Blob([raw], {type:page.types[file]})));
        pending.set(file, result);
        result.catch(() => pending.delete(file));
      }
      return pending.get(file);
    }
    const display = async img => {
      try { img.src = await imageUrl(img.dataset.sealed); }
      catch {
        if (img.alt) img.alt += ' (사진을 불러오려면 새로고침해 주세요)';
        img.dispatchEvent(new Event('error'));
      }
    };
    const observer = new IntersectionObserver(entries => {
      for (const {isIntersecting, target} of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        display(target);
      }
    }, {rootMargin:'250px'});
    window.observeInviteImage = img => observer.observe(img);
    const style = document.createElement('style');
    style.textContent = page.css;
    document.head.append(style);
    document.title = page.title;
    document.body.innerHTML = page.body;
    document.querySelectorAll('img[data-sealed]').forEach(window.observeInviteImage);
    for (const code of page.scripts) {
      const script = document.createElement('script');
      script.src = URL.createObjectURL(new Blob([code], {type:'text/javascript'}));
      await new Promise((resolve,reject) => {
        script.onload = resolve;
        script.onerror = reject;
        document.body.append(script);
      });
      URL.revokeObjectURL(script.src);
    }
  } catch {
    cover.classList.remove('opening');
    heading.textContent = '초대장';
    if (!cover.isConnected) document.body.replaceChildren(cover);
    notice.textContent = '초대장을 열 수 없어요. 전달받으신 링크 전체로 다시 열어 주세요.';
  }
})();
