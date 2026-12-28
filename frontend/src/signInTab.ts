// Opens the AI account sign in as a tab. AI Connect asks for a small window and has no setting for it (0.1.28), so
// this leaves out the size it asks for. The name is the one AI Connect gives that window; every other call to
// window.open is passed on as it is. If the name changes, the sign in is a small window again and still works.

const SIGN_IN_WINDOW = 'aiconnect-sign-in';

export function openSignInAsTab(): void {
  const open = window.open.bind(window);
  window.open = (url, target, features) => open(url, target, target === SIGN_IN_WINDOW ? undefined : features);
}
