const hud = document.querySelector('.hud');
const menuButton = document.querySelector('#mobile-menu-button');
const mapButton = document.querySelector('#mobile-minimap-button');
const menu = document.querySelector('#mobile-menu-body');
const open = button => button.getAttribute('aria-expanded') === 'true';

function closeMenu() {
  menuButton.setAttribute('aria-expanded', 'false');
  for (const detail of menu.querySelectorAll('details[open]')) detail.open = false;
}

menuButton.addEventListener('click', () => {
  if (open(menuButton)) closeMenu();
  else {
    mapButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-expanded', 'true');
  }
});

mapButton.addEventListener('click', () => {
  closeMenu();
  mapButton.setAttribute('aria-expanded', String(!open(mapButton)));
});

document.addEventListener('pointerdown', event => {
  if (open(menuButton) && !hud.contains(event.target)) closeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || hud.inert) return;
  if (open(menuButton)) {
    closeMenu();
    menuButton.focus();
  } else if (open(mapButton)) {
    mapButton.setAttribute('aria-expanded', 'false');
    mapButton.focus();
  }
});

// The game already makes its HUD inert for every modal, including gamepad-triggered ones.
let returnToMenu = false;
new MutationObserver(() => {
  if (hud.inert) {
    if (open(menuButton)) {
      returnToMenu = true;
      closeMenu();
    }
    mapButton.setAttribute('aria-expanded', 'false');
  } else if (returnToMenu) {
    returnToMenu = false;
    if (document.activeElement === document.body || menu.contains(document.activeElement)) {
      menuButton.focus({ preventScroll: true });
    }
  }
}).observe(hud, { attributes: true, attributeFilter: ['inert'] });
