import { OFFICIAL_FORMS } from './official_form_index.js';

export function appendOfficialForms(container, nationalId) {
  const forms = OFFICIAL_FORMS[nationalId];
  if (!forms?.length) return;
  const section = document.createElement('details');
  const label = document.createElement('summary');
  label.textContent = '다른 모습 보기 (' + forms.length + ')';
  section.append(label);
  section.addEventListener('toggle', () => {
    if (!section.open || section.childElementCount > 1) return;
    const gallery = document.createElement('div');
    gallery.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:.5rem';
    for (const [name, index] of forms) {
      const card = document.createElement('figure');
      card.style.margin = '0';
      const photo = document.createElement('img');
      photo.width = 112;
      photo.height = 112;
      photo.style.cssText = 'max-width:100%;object-fit:contain';
      photo.loading = 'lazy';
      photo.alt = name;
      photo.src = new URL('../../assets/pokemon-forms/' + nationalId + '-' + index + '.webp', import.meta.url).href;
      const caption = document.createElement('figcaption');
      caption.textContent = name;
      card.append(photo, caption);
      gallery.append(card);
    }
    section.append(gallery);
  });
  container.append(section);
}
