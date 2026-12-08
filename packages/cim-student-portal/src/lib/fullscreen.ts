// Full screen for a proctored test. Browsers without it (iPhone) carry on in the page.

export async function enterFullscreen() {
  await document.documentElement.requestFullscreen?.().catch(() => {});
}

export async function exitFullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen?.().catch(() => {});
}
