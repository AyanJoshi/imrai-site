// Contact address. While this is empty, every "Get in touch" stays off the site.
// Put the approved address between the quotes and it appears on all five pages.
const contact = "";

if (contact) {
  for (const el of document.querySelectorAll("[data-contact]")) el.hidden = false;
  for (const el of document.querySelectorAll("[data-until-contact]")) el.hidden = true;
  for (const a of document.querySelectorAll("a[data-mail]")) {
    a.href = "mailto:" + contact;
    if (a.dataset.mail === "show") a.textContent = contact;
  }
}
