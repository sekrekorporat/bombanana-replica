/* Research parts (SPEC V7–V13, C7, C8, L1–L3) exposed to the classic scripts as window.Parts. Original code/art. */
import {boom} from './boom.js?v=v13b';
import {Wheel} from './wheel.js?v=v13b';
import {renderComicLobby,lobbyStartable} from './lobby.js?v=v13b';
import {SKETCHES} from './sketches.js?v=v13b';
import {openSettings,loadSettings} from './screens.js?v=v13b';
let wheel=null;
window.Parts={boom,renderComicLobby,lobbyStartable,SKETCHES,openSettings,loadSettings,
  wheel(opt){if(!wheel)wheel=new Wheel(document.body,opt);else wheel.opt=opt;return wheel;}};
window.dispatchEvent(new Event('parts-ready'));
