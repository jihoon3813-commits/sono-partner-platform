'use strict';
const support = [
  ['간호사 병원 동행', '2회', '4회', '6회'],
  ['수술 입원 시 전문 간병', '3일', '6일', '9일'],
  ['서울 종합병원 입·퇴원 차량', '', '2회', '4회'],
  ['수술 후 가사도우미', '', '1회', '2회'],
  ['수술 후 정리수납', '', '1회', '2회'],
  ['치료 목적 제휴 숙박', '', '', '1박']
];
const byId = id => document.getElementById(id);
const form = byId('consult-form');
function selectPlan(count) {
  document.querySelectorAll('[data-plan]').forEach(button => {
    button.setAttribute('aria-pressed', String(Number(button.dataset.plan) === count));
  });
  byId('plan-label').textContent = count + '구좌 월 납입금';
  const won = document.createElement('small');
  won.textContent = '원';
  byId('plan-price').replaceChildren((count * 18000).toLocaleString('ko-KR'), won);
  byId('plan-total').textContent = '250회 납입 · 총 ' + (count * 450).toLocaleString('ko-KR') + '만 원';
  const rows = support.map(row => {
    const line = document.createElement('div');
    const label = document.createElement('dt');
    const amount = document.createElement('dd');
    label.textContent = row[0];
    amount.textContent = row[count] || '해당 없음';
    if (!row[count]) amount.classList.add('na');
    line.append(label, amount);
    return line;
  });
  byId('plan-list').replaceChildren(...rows);
}
document.querySelectorAll('[data-plan]').forEach(button => {
  button.addEventListener('click', () => selectPlan(Number(button.dataset.plan)));
});
selectPlan(1);

function setInterest(topic) {
  const choice = [...form.elements.topic].find(input => input.value === topic);
  if (choice) choice.checked = true;
}
document.querySelectorAll('[data-interest]').forEach(link => {
  link.addEventListener('click', () => setInterest(link.dataset.interest));
});
document.querySelectorAll('details[data-track]').forEach(details => {
  details.addEventListener('toggle', () => {
    if (details.open) setInterest(details.dataset.track);
  });
});
document.querySelectorAll('[data-open]').forEach(button => {
  button.addEventListener('click', () => {
    const dialog = byId(button.dataset.open);
    if (dialog.id === 'share') byId('share-status').textContent = '';
    dialog.showModal();
  });
});
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
});
byId('menu').querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => byId('menu').close());
});
const summary = byId('share-summary');
const shareStatus = byId('share-status');
byId('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(summary.value);
    shareStatus.textContent = '상품 요약과 공식 링크를 복사했어요.';
  } catch {
    summary.focus();
    summary.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch {}
    shareStatus.textContent = copied ? '상품 요약과 공식 링크를 복사했어요.' : '위 요약을 길게 눌러 복사해 주세요.';
  }
});
if (navigator.share) {
  byId('native-share').hidden = false;
  byId('native-share').addEventListener('click', async () => {
    try {
      await navigator.share({title:'더 해피 450 ONE 가족 안내', text:summary.value.split('\n')[0], url:'https://sono-partners.com/products/happy450'});
    } catch (error) {
      if (error.name !== 'AbortError') shareStatus.textContent = '요약과 링크 복사를 이용해 주세요.';
    }
  });
}

const phone = form.elements.phone;
phone.addEventListener('input', () => {
  const digits = phone.value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) phone.value = digits;
  else if (digits.length <= 7) phone.value = digits.slice(0,3) + '-' + digits.slice(3);
  else phone.value = digits.slice(0,3) + '-' + digits.slice(3,-4) + '-' + digits.slice(-4);
  phone.setCustomValidity('');
});
phone.addEventListener('invalid', () => {
  phone.setCustomValidity('휴대폰 번호를 확인해 주세요. 예: 010-0000-0000');
});
form.addEventListener('submit', event => {
  event.preventDefault();
  byId('done-topic').textContent = form.elements.topic.value || '일반 상품 상담';
  byId('done-time').textContent = '평일 ' + form.elements.callTime.value;
  form.reset();
  phone.setCustomValidity('');
  form.hidden = true;
  byId('complete').hidden = false;
  byId('complete').focus();
});
byId('reset-form').addEventListener('click', () => {
  byId('complete').hidden = true;
  form.hidden = false;
  form.elements.customer.focus();
});
const consult = byId('consult');
const dock = byId('dock');
const observer = new IntersectionObserver(entries => {
  const visible = entries[0].isIntersecting;
  dock.classList.toggle('off', visible);
  dock.inert = visible;
});
observer.observe(consult);
