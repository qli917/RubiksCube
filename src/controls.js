const CAMERA_KEYS = {
  '1': 'front',
  '2': 'left',
  '3': 'right',
  '4': 'top',
  '5': 'back',
  '6': 'orbit',
  '7': 'cinematic',
};

export const installControls = (rubikScene, onHudToggle) => {
  addEventListener('keydown', async (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (CAMERA_KEYS[key]) {
      rubikScene.setCameraMode(CAMERA_KEYS[key]);
      return;
    }
    switch (key) {
      case 'e':
        rubikScene.rubik.explode();
        break;
      case 'a':
        rubikScene.rubik.assemble();
        break;
      case 'r':
        rubikScene.rubik.toggleRotation();
        break;
      case 't':
        rubikScene.toggleInfiniteTumble();
        break;
      case 'o':
        rubikScene.toggleOrbitControls();
        break;
      case 'x':
        rubikScene.reset();
        break;
      case ' ':
        event.preventDefault();
        rubikScene.rubik.togglePaused();
        break;
      case 'f':
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
        break;
      case 'h':
        onHudToggle();
        break;
      case 'c':
        rubikScene.cycleCameraMode();
        break;
    }
  });
};
