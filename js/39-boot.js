/* 起動処理。読み込み順のいちばん最後に置く。

   GameSystem のコンストラクタは、このファイルより前に読み込まれた
   仕組み (信号 SignalSystem / 障害 IncidentSystem / 出入区計画 DepotDispatcher) を
   組み立てる。そのため、インスタンスの生成だけをここまで遅らせている。
   js/23-game.js の中で new していたときは、後ろのファイルがまだ読み込まれておらず
   「SignalSystem is not defined」で落ちていた。 */

const game = new GameSystem();
globalThis.game = game;   // 新線の行先の確認 (js/38t・38o) は globalThis.game を見る。検証 (tools/harness.js) と同じにする

window.onload = () => game.init();

window.onerror = function (msg) { console.error(msg); };
