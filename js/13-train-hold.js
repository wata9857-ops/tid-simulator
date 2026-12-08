/* このファイルは index.html から分割されたものです。
   Train: 抑止(信号待ち)判定と着発番線の選択 */
Train.prototype.checkHold = function (isStarting) {
        /* ★この抑止が「ふだんの運転整理」(待避・続行間隔・始発の間隔) によるものかの印。
           trainStalledAbnormally() が、ふだんの待避で止まっている列車を
           「異常で止まっている列車」と取り違えないために使う。 */
        this._routineHold = false;
        const blks = this.game.trackMgr.blocks[this.trackId];
        /* 事業用列車の途中の長い停車 (訓練・待ち合わせ。js/38b-night-work.js の stops)。
           その駅を発車する時刻まで止める */
        if (this.workStops && blks && blks[this.currBlockIndex]) {
            const until = this.workStops[blockStationName(blks[this.currBlockIndex])];
            if (until && this.game.currentTime < until) { this._routineHold = true; this.workStopHold = true; return true; }
        }
        this.workStopHold = false;
        const nextIdx = this.currBlockIndex + this.dir;
        let targetTrackId = this.trackId; // ★変数のスコープを関数全体に広げてエラーを防止

        /* ★折り返した直後は、到着した番線 (反対方向の線路) に留まっている。
           前方は「発車で入る線路」で見る。自分の線路で見ると、
           複々線・分岐線の端では線路の無い区間を指してしまい、
           発車できないままホームを占め続けてしまう。 */
        const aheadTrackId = this.turnbackTrack || this.trackId;
        const aheadBlks = this.game.trackMgr.blocks[aheadTrackId] || blks;
        /* ★貨物ターミナルの着発線にいる列車は、後ろから来る優等列車・前を走る列車を
           「出ていく本線」で見る (js/34-freight-terminals.js)。着発線そのものの前後は
           線路の無いプレースホルダなので、そこを見ると本線の様子が分からず、
           優等列車の直前へ飛び出したり、前の列車に詰めて発車したりしていた。
           以前の旅客駅 (鷹取など) の待避線に停まっていたときと同じく、本線の列車を見て判断する。 */
        const ownTrack = isFreightTerminalTrack(this.trackId) ? aheadTrackId : this.trackId;

        /* ★信号現示による停止判定 (js/25-signals.js)。
           転てつ器故障・信号故障など、進路が構成できない障害が
           前方にある場合はここで止まる。
           在線・見合わせによる停止は下の従来の判定と同じ結果になるので、
           ここでは障害の分だけを見る (既存の動きを変えないため)。 */
        if (this.game.signals && this.game.signals.hasFault(aheadTrackId, nextIdx)) {
            this.signalAspect = "R";
            return true;
        }
        
        if (nextIdx >= 0 && nextIdx < aheadBlks.length) {
            let nextBlk = aheadBlks[nextIdx];
            // 線路の無い区間へは進めない (線区の端)。ただし直通・駅の違う乗り移りで別の線路へ出られるときは、その先が空いているかを見る
            if (nextBlk.x === -1000) {
                const br = this.departBridge ? this.departBridge() : null;
                if (!br) return true;
                if (this.game.trackMgr.isSuspended(br.track, br.idx, this)) return true;
                return br.block.lanes.every(l => l !== null && l !== this);
            }
            /* ★指令の着発番線変更。指定の番線が空くまでは手前で待つ
               (待ちの上限を過ぎると reservedEntry が予約を取りやめる)。 */
            if (this.viaSwitchHold()) return true;
            const resv = this.reservedEntry(nextIdx);
            if (resv && !resv.free) return true;
            const currentBlk = blks[this.currBlockIndex]; // ★追加
            
            if (nextBlk && nextBlk.stationIdx !== undefined) {
                // 尼崎駅への直接進入判定
                if (nextBlk.stationIdx === STATION_MAP["尼崎"]) {
                    if (this.dir === 1 && this.trackId === "Fukuchi_Up") {
                        // 特急 (こうのとり) は列車線 (外側線) へ
                        targetTrackId = TOZAI_THROUGH_DESTS.includes(this.dest) ?
                            "Tozai_Up" : (this.type === "特急" ? "Up_Out" : "Up_In");
                    } else if (this.dir === 1 && !this.trackId.includes("Tozai") && TOZAI_THROUGH_DESTS.includes(this.dest)) {
                        targetTrackId = "Tozai_Up";
                    } else if (this.dir === -1 && !this.trackId.includes("Fukuchi") && FUKUCHI_THROUGH_DESTS.includes(this.dest)) {
                        targetTrackId = "Fukuchi_Down";
                    } else if (this.dir === -1 && this.trackId === "Tozai_Down") {
                        targetTrackId = FUKUCHI_THROUGH_DESTS.includes(this.dest) ?
                            "Fukuchi_Down" : "Down_In";
                    }
                }
                
                /* 複々線の端 (西明石・草津) での内外の振り分け。
                   move() とまったく同じ判定を通す
                   (走行線路の規則は js/24-service-rules.js に1か所) */
                if ((nextBlk.stationIdx === STATION_MAP["西明石"] || nextBlk.stationIdx === STATION_MAP["草津"]) &&
                    innerTrackExists(nextBlk.stationIdx) && this.trackId.includes("Out")) {
                    const entering = (nextBlk.stationIdx === STATION_MAP["西明石"]) ? (this.dir === 1) : (this.dir === -1);
                    if (entering && this.wantTrackAt(nextBlk.stationIdx).includes("In")) {
                        const inTrackId = this.trackId.replace("Out", "In");
                        const tBlks = this.game.trackMgr.blocks[inTrackId];
                        if (tBlks) {
                            const targetNextBlk = tBlks.find(b => b.stationIdx === nextBlk.stationIdx);
                            // move() と同じく「この列車が入れる番線」があるかで決める (停まる列車はホームのある番線)
                            if (targetNextBlk && this.findFreeLane(targetNextBlk) !== -1) {
                                targetTrackId = inTrackId;
                            }
                        }
                    }
                }
            }

            /* ★尼崎を発車するときの分岐 (move() と同じ判定) */
            if (currentBlk && currentBlk.stationIdx === STATION_MAP["尼崎"]) {
                if (this.dir === 1 && this.trackId.indexOf("Tozai") !== 0 &&
                    TOZAI_THROUGH_DESTS.includes(this.dest)) {
                    targetTrackId = "Tozai_Up";
                } else if (this.dir === -1 && this.trackId.indexOf("Fukuchi") !== 0 &&
                    FUKUCHI_THROUGH_DESTS.includes(this.dest)) {
                    targetTrackId = "Fukuchi_Down";
                }
            }

            // 西明石・草津からの発車時の転線予測も move() と揃える
            if (currentBlk && (currentBlk.stationIdx === STATION_MAP["西明石"] ||
                               currentBlk.stationIdx === STATION_MAP["草津"])) {
                const here = currentBlk.stationIdx;
                const entering = (here === STATION_MAP["西明石"]) ? (this.dir === 1) : (this.dir === -1);
                if (entering && this.trackId.includes("Out") && this.wantTrackAt(here).includes("In")) {
                    targetTrackId = this.trackId.replace("Out", "In");
                } else if (!entering && this.trackId.includes("In") &&
                           blockStationName(currentBlk) !== this.dest) {
                    targetTrackId = this.trackId.replace("In", "Out");
                }
            }

            /* 折り返し後の発車は、渡り線で反対方向の線路へ入る。
               満線の判定もそちらで行う (move() と同じ判定を通す) */
            if (this.turnbackTrack && this.turnbackTrack !== this.trackId) {
                targetTrackId = this.turnbackTrack;
            }

            if (resv) {
                // 指定の番線は空いている。以降の間隔の判定は指定の線路で行う
                targetTrackId = resv.trackId;
            } else if (targetTrackId !== this.trackId) {
                let tBlks = this.game.trackMgr.blocks[targetTrackId];
                // ★修正: 転線先のブロック配列を定義・取得する
                if (tBlks) {
                    // ★尼崎のハードコーディングを廃止し、実際の進入先駅ブロックまたは同一座標で満線判定を動的に行う
                    let targetNextBlk = tBlks.find(b => (nextBlk.stationIdx !== undefined && b.stationIdx === nextBlk.stationIdx) || Math.abs(b.x - nextBlk.x) < 20);
                    // 使える番線が空いていなければ進入できない (move() と同じ判定)
                    if (targetNextBlk && this.findFreeLane(targetNextBlk, targetTrackId) === -1) return true;
                }
            } else {
                /* 満線でも、終着列車は反対側の着発線へ入れることがある (move() と同じ判定)。
                   ★「どこか1本でも空いていれば入れる」と見ていたのを、move() と同じ番線の選び方にした
                     (進路・ホームの決まりで入れない空き番線を数えない / 渡り線で隣の線路・反対側の番線へ入れるなら入れる)。
                     以前は入れないのに発車して駅の手前で止まり、後続も含めて詰まっていた (利用者の指摘 2026-10) */
                if (this.findFreeLane(nextBlk) === -1 && !this.terminalCrossArrival(nextBlk) &&
                    !this.siblingPlatformEntry(nextBlk, true) && !this.crossoverReliefEntry(nextBlk)) return true;
            }
        }
        
        // 段階開通の区間: 確認列車の許可があれば受け取る (無ければ止まる)
        if (this.game.recovery) this.game.recovery.tryGrant(this, aheadTrackId, nextIdx);
        if (this.game.trackMgr.isSuspended(aheadTrackId, nextIdx, this)) return true;

        // 単線区間 (一閉塞一列車)
        if (this.singleTrackBlocked(nextIdx, aheadTrackId)) return true;

        if (isStarting) {
                 if (this.startName === "向日町操") return false;

                 /* ★同じ種別が短い間隔で3本続く「団子」を作らない。

                    抑えるのは「まだ始発駅を出ていない列車」だけにする。
                    途中駅でも止めてみたところ、止めた列車の後ろにまた
                    同じ種別が溜まり、駅にとまったままの列ができて
                    1分以上動けない列車が 10% → 28% に増えた。
                    走り出した列車の間隔は、下の続行間隔の判定と
                    calcTravelTime() の減速 (js/14-train-turnback.js) で
                    ゆるやかに開ける。
                    js/16-train-adjust.js の「団子を作らない」を参照。 */
                 if (!this.hasDeparted && this.shouldHoldForConvoy()) { this._routineHold = true; return true; }
                 /* ★始発駅から同じ向きの列車を続けて出さない (js/16-train-adjust.js の originHeadwayHold)。 */
                 if (!this.hasDeparted && this.originHeadwayHold()) { this._routineHold = true; return true; }

                 /* ★見合わせ区間へ向かう列車は、先が詰まっていれば駅間へ出さずにこの駅で抑止する
                      (suspensionQueueHold)。手前で折り返す列車には掛けない。下の7分の強制発車より前に見る
                      (強制発車させると、駅間で見合わせの解除まで止まってしまう)。 */
                 if (!trainShortTurning(this) && this.stuckTime < 5400 && blks[this.currBlockIndex] &&
                     isRealStationBlock(blks[this.currBlockIndex]) &&
                     this.game.trackMgr.manualSuspensions.some(m => m.trackId === this.trackId &&
                         (this.dir === 1 ? m.start > this.currBlockIndex && m.start - this.currBlockIndex <= UNITS_PER_STATION * 30
                                         : m.end < this.currBlockIndex && this.currBlockIndex - m.end <= UNITS_PER_STATION * 30)) &&
                     suspensionQueueHold(this, blks)) { this.game.queueHoldTicks = (this.game.queueHoldTicks || 0) + 1; return true; }

                 // 7分(420秒)以上スタックしている場合は間隔調整を無視して強制発車(デッドロック回避)
                 if (this.stuckTime > 420) return false;

                 const currentBlock = blks[this.currBlockIndex];
                 const currentStIdx = currentBlock.stationIdx;
                 const currentStName = currentBlock.hoppoStationName || (currentStIdx >= 0 ? STATIONS[currentStIdx].name : "");

                 // 【追加】運転見合わせ・異常列車に伴う主要駅での広域抑止ロジック
                 let suspendAheadDist = -1;
                 for (let m of this.game.trackMgr.manualSuspensions) {
                     if (m.trackId === this.trackId || m.trackId === targetTrackId) {
                         if (this.dir === 1 && m.start > this.currBlockIndex) {
                             if (suspendAheadDist === -1 || (m.start - this.currBlockIndex) < suspendAheadDist) {
                                 suspendAheadDist = m.start - this.currBlockIndex;
                             }
                         } else if (this.dir === -1 && m.end < this.currBlockIndex) {
                             if (suspendAheadDist === -1 || (this.currBlockIndex - m.end) < suspendAheadDist) {
                                 suspendAheadDist = this.currBlockIndex - m.end;
                             }
                         }
                     }
                 }

                 // ★追加: 個別トラブル列車の検知
                 let targetBlks = this.game.trackMgr.blocks[targetTrackId] || blks;
                 let troubleAheadDist = -1;
                 let maxScanTrouble = UNITS_PER_STATION * 15;
                 for (let k = 1; k <= maxScanTrouble; k++) {
                     let idx = this.currBlockIndex + (this.dir * k);
                     if (idx >= 0 && idx < targetBlks.length) {
                         let hasTrouble = targetBlks[idx].lanes.some(l => l !== null && l.dir === this.dir && trainStalledAbnormally(l, 300));
                         if (hasTrouble) {
                             troubleAheadDist = k;
                             break;
                         }
                     }
                 }

                 let effectiveAheadDist = -1;
                 if (suspendAheadDist !== -1 && troubleAheadDist !== -1) effectiveAheadDist = Math.min(suspendAheadDist, troubleAheadDist);
                 else if (suspendAheadDist !== -1) effectiveAheadDist = suspendAheadDist;
                 else if (troubleAheadDist !== -1) effectiveAheadDist = troubleAheadDist;

                 // 手前で折り返す列車は見合わせ区間へ入らないので、この抑止は掛けない
                 if (effectiveAheadDist !== -1 && !trainShortTurning(this)) {
                     // 貨物ターミナルの着発線でも、前方が止まっているうちは本線へ出ずに待つ
                     const isMajorOrOvertake = OVERTAKE_STATIONS.includes(currentStName) || SWITCHABLE_STATIONS.includes(currentStName) ||
                                               !!FREIGHT_TERMINALS[currentStName];
                     if (isMajorOrOvertake) {
                         // 長引きそうな場合はより遠くの駅でも抑止 (timer > 600 で約10分、または個別トラブル検知)
                         let isProlonged = (this.game.emergencyState && this.game.emergencyState.timer > 600) || (troubleAheadDist !== -1);
                         let holdThreshold = isProlonged ? Math.ceil(UNITS_PER_STATION * 15) : Math.ceil(UNITS_PER_STATION * 8);
                         
                         if (effectiveAheadDist < holdThreshold) {
                             // 駅間に詰まるのを防ぐため、ここで発車を見合わせる
                             // ただし、長時間の抑止によるデッドロックを防ぐため、スタック時間が非常に長い場合は除く
                             if (this.stuckTime < 1800) { 
                                 return true;
                             }
                         }
                     }
                 }
                 // 【追加終了】

                 /* ★待避・先行の先読み (js/27-operations.js の planOvertakes。利用者の指摘 ⑥)。
                      優等列車との追いつき・満線を前もって見積もった決定があれば、それに従う。
                      "yield" … ここで待避する / "go" … 待避せずに先行する (下の待避の判定を飛ばす)。
                      続行間隔・閉塞の判定はそのまま通す。 */
                 const ovPlan = (this.game.ops && this.game.ops.overtakePlanFor) ? this.game.ops.overtakePlanFor(this, currentStName) : null;
                 if (ovPlan === "yield") { this._routineHold = true; return true; }
                 const planGo = (ovPlan === "go");

                 // ★修正: 三ノ宮など独立した並走駅での謎の抑止を防ぐため、別線路(In/Out)のチェックは合流・待避駅に限定
                 const isMergeOrOvertake = OVERTAKE_STATIONS.includes(currentStName) || !!FREIGHT_TERMINALS[currentStName] || ["草津", "京都", "高槻", "新大阪", "大阪", "尼崎", "芦屋", "西明石", "兵庫"].includes(currentStName);

                 // ====================================================================
                 // ★新規追加: 駅構内での発車優先順位の厳格な調停ロジック（デッドロック完全排除）
                 // 同じ駅（同一ブロック）で発車タイミングを迎えた列車の優先順位を評価し、
                 // 最優先の1本だけが発車権を得るようにする。
                 // ====================================================================
                 // ====================================================================
                 // ★超強化: デッドロック完全排除と不要な遅延防止ロジック
                 // ====================================================================
                 if (currentBlock && (currentBlock.isStation || currentBlock.hoppoStationName)) {
                     let checkTracks = [ownTrack];
                     if (isMergeOrOvertake) {
                         if (ownTrack.includes("In")) checkTracks.push(ownTrack.replace("In", "Out"));
                         else if (ownTrack.includes("Out")) checkTracks.push(ownTrack.replace("Out", "In"));
                     }
                     
                     let shouldYieldToSameStation = false;
                     for (let tId of checkTracks) {
                         let cBlks = this.game.trackMgr.blocks[tId];
                         if (cBlks && cBlks[this.currBlockIndex]) {
                             for (let l of cBlks[this.currBlockIndex].lanes) {
                                 // ★改善: 同一駅に優等列車が客扱い中(timer>15)で存在する場合も確実に待避を維持させる
                                 if (l && l !== this && l.dir === this.dir && ["holding", "waiting_start", "stopped"].includes(l.state)) {
                                     let myPri = this.getPriority();
                                     let otherPri = l.getPriority();
                                     
                                     // 同格以下の場合は発車間近(timer<=15)のみ競合とみなす
                                     if (otherPri <= myPri && l.timer > 15) continue;
                                     
                                     // 向かう先の路線(targetTrackId)が異なる場合は干渉させず並走発車を許可する
                                     let myTarget = targetTrackId;
                                     let otherTarget = l.trackId; 
                                     // 相手が合流・分岐駅で転線する予定があるか予測する
                                     if (currentStName === "西明石") {
                                       if (l.dir === 1 && l.trackId.includes("Out") && ["普通", "快速"].includes(l.type)) {
                                        let timeH = (this.game.currentTime / 3600) % 24;
                                        let isMorningRushUpRapid = (l.type === "快速" && timeH >= 7.4 && timeH < 8.6);
                                        if (!isMorningRushUpRapid) otherTarget = l.trackId.replace("Out", "In");
                                              } else if (l.dir === -1 && l.trackId.includes("In") && l.dest !== "西明石") {
                                               otherTarget = l.trackId.replace("In", "Out");
                                              }
                                    } else if (currentStName === "草津") {
                                        if (l.dir === -1 && l.trackId.includes("Out") && ["普通", "快速"].includes(l.type)) {
                                              otherTarget = l.trackId.replace("Out", "In");
                                              } else if (l.dir === 1 && l.trackId.includes("In") && l.dest !== "草津") {
                                              otherTarget = l.trackId.replace("In", "Out");
                                              }
                                    } else if (currentStName === "尼崎") {
                                     if (l.dir === 1 && l.trackId === "Fukuchi_Up") {
                                              otherTarget = TOZAI_THROUGH_DESTS.includes(l.dest) ? "Tozai_Up" : "Up_In";
                                              } else if (l.dir === 1 && !l.trackId.includes("Tozai") && TOZAI_THROUGH_DESTS.includes(l.dest)) {
                                              otherTarget = "Tozai_Up";
                                              } else if (l.dir === -1 && !l.trackId.includes("Fukuchi") && FUKUCHI_THROUGH_DESTS.includes(l.dest)) {
                                              otherTarget = "Fukuchi_Down";
                                              } else if (l.dir === -1 && l.trackId === "Tozai_Down") {
                                              otherTarget = FUKUCHI_THROUGH_DESTS.includes(l.dest) ? "Fukuchi_Down" : "Down_In";
                                            }
                                    }
                                     // 互いに「同じ線路に進入しようとしている場合」のみ干渉と判定する
                                    let isSameDestination = (myTarget === otherTarget);
                                     
                                     if (isSameDestination) {
                                         // 1. 種別優先度が高い列車がいれば無条件で譲る
                                         /* 追い抜きをしない駅 (徳庵・放出) では、優等列車だからといって譲らない
                                            (着いた順に出る。利用者の指摘 ②) */
                                         /* 停車駅がほとんど同じ普通と快速は格の差が無いものとして扱う
                                            (js/38c-dispatch-rules.js の stopPatternSimilar。利用者の指摘 ③) */
                                         if (otherPri > myPri && NO_PASSING_STATIONS.indexOf(currentStName) < 0 &&
                                             !(typeof stopPatternSimilar === "function" && stopPatternSimilar(this, l))) {
                                             // ★前段階予測: 優等列車が前方詰まり等で15秒以上発車できずにいる場合は譲らずに逃げ切る
                                             if (l.stuckTime > 15) {
                                                 // 譲らない (デッドロック回避のため自分が先に出る)
                                             } else {
                                                 shouldYieldToSameStation = true;
                                                 break;
                                             }
                                         } 
                                         // 2. 同種別の場合の高度な調停
                                         else if (otherPri === myPri) {
                                             // 相手が既に発車プロセスに入っている(timer<=0)なら確実に譲る
                                             if (l.timer <= 0 && this.timer > 0) {
                                                 shouldYieldToSameStation = true;
                                                 break;
                                             }
                                             // 待機時間に20秒以上の差があれば、長く待っている方を確実優先
                                             if (l.stuckTime > this.stuckTime + 20) {
                                                 shouldYieldToSameStation = true;
                                                 break;
                                             } else if (Math.abs(l.stuckTime - this.stuckTime) <= 20) {
                                                 // 両者膠着状態の場合、列車番号比較で確実に決着をつける
                                                 if (l.trainNo > this.trainNo) {
                                                     shouldYieldToSameStation = true;
                                                     break;
                                                 }
                                             }
                                         }
                                     }
                                 }
                             }
                         }
                         if (shouldYieldToSameStation) break;
                     }
                     if (shouldYieldToSameStation && !planGo) { this._routineHold = true; return true; }
                 }
                 // ====================================================================

                 // 【追加①】同駅・後方近傍の優等列車発車優先ロジック
                 let yieldCheckTracks = [ownTrack];
                 if (isMergeOrOvertake) {
                     if (ownTrack.includes("In")) yieldCheckTracks.push(ownTrack.replace("In", "Out"));
                     else if (ownTrack.includes("Out")) yieldCheckTracks.push(ownTrack.replace("Out", "In"));
                 }

             // ★改善②: 優等列車からの逃げ切り最優先ロジック（待避不能駅での意味不明な抑止を完全排除）
             // 貨物ターミナルの着発線は待避できる場所 (優等列車を先に通してから出る)
             if (!PASSING_STATIONS.includes(currentStName) && !FREIGHT_TERMINALS[currentStName]) {
                 let approachingHigherPriority = false;
                 const escapeCheckDist = Math.ceil(UNITS_PER_STATION * 3.0);
                 for (let tId of yieldCheckTracks) {
                     let cBlks = this.game.trackMgr.blocks[tId];
                     if (cBlks) {
                         for (let k = 1; k <= escapeCheckDist; k++) {
                             let idx = this.currBlockIndex - (this.dir * k);
                             if (idx >= 0 && idx < cBlks.length) {
                                 for (let l of cBlks[idx].lanes) {
                                     if (l && l !== this && l.dir === this.dir && l.getPriority() > this.getPriority()) {
                                         approachingHigherPriority = true;
                                         break;
                                     }
                                 }
                             }
                             if (approachingHigherPriority) break;
                         }
                     }
                     if (approachingHigherPriority) break;
                 }
                 // 待避不能駅で優等列車が接近中なら、前方との間隔調整システムを全無視して進む(次ブロックが空いている前提)
                 if (approachingHigherPriority) return false;
             } else {
                     // 待避可能な駅でのみ譲る
                     let yieldToHigher = false;
                     // ★修正: スコープエラー(ReferenceError)を防ぐため isStrictPriorityStation の定義を if ブロックの外に移動
                     let isStrictPriorityStation = ["米原", "草津", "京都", "尼崎", "西明石", "姫路"].includes(currentStName);

                     // ★事象①改善: 芦屋駅・大阪駅などでの満線デッドロック回避
                     // 駅のレーンに空きがない（満線）場合は優等列車の到着を待たずに逃げ切る
                     let currentFreeLanes = 0;
                     let myTrackBlks = this.game.trackMgr.blocks[this.trackId];
                     if (myTrackBlks && myTrackBlks[this.currBlockIndex]) {
                         currentFreeLanes = myTrackBlks[this.currBlockIndex].lanes.filter(l => l === null).length;
                     }

                     if (currentFreeLanes > 0) {
                         let scanDist = isStrictPriorityStation ? 5 : 3;
                         for (let tId of yieldCheckTracks) {
                             let cBlks = this.game.trackMgr.blocks[tId];
                             if (cBlks) {
                                 for (let k = 0; k <= scanDist; k++) {
                                     let idx = this.currBlockIndex - (this.dir * k);
                                     // 修正後
                                     if (idx >= 0 && idx < cBlks.length) {
                                       for (let l of cBlks[idx].lanes) {
                                        if (l && l !== this && l.dir === this.dir && l.state !== "finished") {
                                         if (l.getPriority() > this.getPriority()) {
                    // 接近してくる優等列車の進路を予測する
                                        let otherTarget = l.trackId;
                                            if (currentStName === "西明石") {
                                               if (l.dir === 1 && l.trackId.includes("Out") && ["普通", "快速"].includes(l.type)) {
                                               let timeH = (this.game.currentTime / 3600) % 24;
                                               let isMorningRushUpRapid = (l.type === "快速" && timeH >= 7.4 && timeH < 8.6);
                                            if (!isMorningRushUpRapid) otherTarget = l.trackId.replace("Out", "In");
                                              } else if (l.dir === -1 && l.trackId.includes("In") && l.dest !== "西明石") {
                                                 otherTarget = l.trackId.replace("In", "Out");
                                              }
                                            } else if (currentStName === "草津") {
                                            if (l.dir === -1 && l.trackId.includes("Out") && ["普通", "快速"].includes(l.type)) {
                                                  otherTarget = l.trackId.replace("Out", "In");
                                              } else if (l.dir === 1 && l.trackId.includes("In") && l.dest !== "草津") {
                                               otherTarget = l.trackId.replace("In", "Out");
                                               }
                                             } else if (currentStName === "尼崎") {
                                                if (l.dir === 1 && l.trackId === "Fukuchi_Up") {
                                                otherTarget = TOZAI_THROUGH_DESTS.includes(l.dest) ? "Tozai_Up" : "Up_In";
                                               } else if (l.dir === 1 && !l.trackId.includes("Tozai") && TOZAI_THROUGH_DESTS.includes(l.dest)) {
                                                        otherTarget = "Tozai_Up";
                                                } else if (l.dir === -1 && !l.trackId.includes("Fukuchi") && FUKUCHI_THROUGH_DESTS.includes(l.dest)) {
                                                        otherTarget = "Fukuchi_Down";
                                                } else if (l.dir === -1 && l.trackId === "Tozai_Down") {
                                                  otherTarget = FUKUCHI_THROUGH_DESTS.includes(l.dest) ? "Fukuchi_Down" : "Down_In";
                                                  }
                                             }

                                                  // 目標の線路（targetTrackId）が一致する場合のみ待避する
                                              if (targetTrackId === otherTarget) {
                                                    // 異常な長期抑止(8分以上)をされている優等列車は無視する(デッドロック回避)
                                             /* ★優等列車がこの駅へ入れないなら待たない。優等列車の入れる番線を
                                                自分がふさいでいると、互いに待ち合って動けなくなる
                                                (草津の下り内側線で、普通が快速を待ち、快速は普通の居る番線にしか
                                                入れず、どちらも待ちの上限まで止まっていた)。 */
                                             const hereBlk = (this.game.trackMgr.blocks[otherTarget] || [])[this.currBlockIndex];
                                             let canEnter = true;
                                             if (hereBlk && l.currBlockIndex !== this.currBlockIndex) {
                                                 const hr = (this.game.currentTime / 3600) % 24;
                                                 const pl = stationPreferredLanes(currentStName, otherTarget, l.type, hr, "arrive");
                                                 const needPf = l.passengerStopsAt(currentStName);   // 停まる列車はホームのある番線に限る
                                                 canEnter = hereBlk.lanes.some((x, li) => x === null && (!pl || !pl.length || pl.indexOf(li) >= 0) &&
                                                                                    (!needPf || laneHasPlatform(currentStName, otherTarget, li)));
                                             }
                                             if (canEnter && l.stuckTime < 480 && (typeof amaYieldOk !== "function" || amaYieldOk(this, l, k)) &&
                                                 overtakeWorthWaiting(this, l, k, currentStName)) {
                                                  yieldToHigher = true;
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    }
                                 }
                             }
                         }
                     } // ← ★このカッコが抜けていました

                     // ★確実な抑止: 厳格な駅では最大10分(600秒)まで優等列車を待ち続ける。
                     // これにより、西明石で300秒待機する新規生成の快速を、普通列車が確実に待つようになる。
                     let maxWaitTime = isStrictPriorityStation ? 600 : 360;
                     if (yieldToHigher && !planGo && this.stuckTime < maxWaitTime) { this._routineHold = true; return true; }
                 }

             // ----- 琵琶湖線内での新快速 待避優先ロジック -----
             if (["普通", "快速"].includes(this.type)) {
                 if (currentStIdx !== undefined && currentStIdx >= STATION_MAP["京都"] && OVERTAKE_STATIONS.includes(currentStName)) {
                     let approachingSpecialRapid = false;
                     const checkDist = UNITS_PER_STATION * 2;
                     for (let k = 0; k <= checkDist; k++) {
                         let idx = this.currBlockIndex - (this.dir * k);
                         if (idx >= 0 && idx < blks.length) {
                             for(let l of blks[idx].lanes) {
                                 if (l && l !== this && l.type === "新快速" && l.dir === this.dir &&
                                     !(typeof stopPatternSimilar === "function" && stopPatternSimilar(this, l))) {
                                     /* 新快速がこの駅へ入れないなら待たない (自分が新快速の入る番線を
                                        ふさいでいると、互いに待ち合う)。停まる新快速はホームのある番線に限る。 */
                                     const hb = blks[this.currBlockIndex];
                                     const needPf = l.passengerStopsAt(currentStName);
                                     if (k > 0 && hb && !hb.lanes.some((x, li) => x === null &&
                                             (!needPf || laneHasPlatform(currentStName, this.trackId, li)))) continue;
                                     approachingSpecialRapid = true;
                                     break;
                                 }
                             }
                         }
                         if (approachingSpecialRapid) break;
                     }
                     if (approachingSpecialRapid && !planGo && this.stuckTime < 420) { this._routineHold = true; return true; }
                 }
             }
             // ---------------------------------------------------

             // ★修正: 前方スキャン（車間距離チェック）は「自線路のみ」に限定。
             // 並走線路を含めると、別線路を走る優等列車に反応してしまい三ノ宮等で謎の抑止が多発するため完全排除。
             // ★修正: 前方スキャン（車間距離チェック）は「自線路のみ」に限定。
             // 並走線路を含めると、別線路を走る優等列車に反応してしまい三ノ宮等で謎の抑止が多発するため完全排除。
             let scanTracks = [ownTrack];
 // 1. 普通・快速・新快速のダンゴ運転防止 ＆ 2. 優先度に基づく接近チェック（高度な動的間隔調整）
             if (["普通", "快速", "新快速"].includes(this.type)) {
                 // 過剰な遠方検知を防ぐため車間距離を適正化
                 /* ★新快速の要求間隔を 3.0駅 → 2.0駅 にした。
                    新快速は該当区間を通して外側線 (列車線) を走るので、
                    京都〜草津の外側線には 新快速8本/時 ＋ 特急4本/時 が乗る。
                    3.0駅 (1駅約1.7分 → 約5.1分) を空けると理論上 11.8本/時 で
                    飽和し、外側線が詰まって36%の列車が1分以上動けなくなった。
                    実際の新快速の続行間隔は3〜4分なので、2.0駅 (約3.4分) が実物に近い。 */
                 const BASE_SPACING = { "普通": 1.5, "快速": 2.0, "新快速": 2.0 };
                 const MIN_SPACING =  { "普通": 1,   "快速": 1,   "新快速": 2 };
                 let requiredSpacing = BASE_SPACING[this.type] * UNITS_PER_STATION;
                 // ★改善: 東西線に向かう・東西線内を走行する列車は規定間隔を短縮して詰まりを防止
                 if (targetTrackId.includes("Tozai") || this.trackId.includes("Tozai")) {
                     requiredSpacing = Math.ceil(UNITS_PER_STATION * 1.0); // 東西線関連は1駅間隔まで詰める
                 }
                 let finalSpacing = Math.max(MIN_SPACING[this.type], Math.ceil(requiredSpacing));
                 
                 // ★改善: 後方の混雑状況を詳細にスキャン（後方の後方も確認）
                 let congestedCountBehind = 0;
                 let checkDistBehind = Math.ceil(UNITS_PER_STATION * 5.0); // 後方約5駅分を広くスキャン
                 if (blks) {
                     for (let k = 1; k <= checkDistBehind; k++) {
                         let idx = this.currBlockIndex - (this.dir * k);
                         if (idx >= 0 && idx < blks.length) {
                             // 同一方向の列車をカウント
                             if (blks[idx].lanes.some(l => l !== null && l.dir === this.dir)) {
                                 congestedCountBehind++;
                             }
                         }
                     }
                 }

                 // 後方に2本以上（後方と、その後方）接近している場合のみ、真の混雑（団子状態）とみなす
                 let isTrulyCongested = (congestedCountBehind >= 2);

                 // ★事象②改善: 列車運行間隔の調整を一部主要駅だけでなく「全駅」で発動するように条件撤廃
                 // 後方に複数列車が詰まっている真の混雑時、または遅延発生時は極力車間を詰める
                 if (isTrulyCongested || this.delayTime > 60 || this.stuckTime > 30) {
                     finalSpacing = MIN_SPACING[this.type];
                 }
                 // さらに東西線内は地下鉄並みの高頻度運転のため、少しでも詰まれば限界(1ブロック)まで間隔を詰める
                 if (this.trackId.includes("Tozai") || targetTrackId.includes("Tozai")) {
                     if (congestedCountBehind >= 1 || this.delayTime > 30 || this.stuckTime > 15) {
                         finalSpacing = 1;
                     }
                 }

                 // --- 実際の干渉チェック ---
                 let conflictAhead = false;
                 for(let k = 1; k <= finalSpacing; k++) {
                      let idx = this.currBlockIndex + (this.dir * k);
                      for (let tId of scanTracks) {
                          let cBlks = this.game.trackMgr.blocks[tId];
                          if (cBlks && idx >= 0 && idx < cBlks.length) {
                              let targetBlock = cBlks[idx];
                              // ★修正: lanes[0] 決め打ちをやめ、全レーンを正確にチェック
                              for (let l of targetBlock.lanes) {
                                  // ★変更：同一線路内の前方列車は、優先度に関わらずすべて干渉対象とする
                                  if (l && l.dir === this.dir && l !== this) { 
                                      if ((targetBlock.isStation || targetBlock.hoppoStationName) && this.findFreeLane(targetBlock) !== -1) continue;

                                      if (l.type === this.type && tId !== this.trackId) {
                                          if (l.stuckTime > this.stuckTime) continue;
                                          if (l.stuckTime === this.stuckTime && this.trackId.includes("Out")) continue;
                                      }

                                      conflictAhead = true;
                                      break; 
                                  }
                              }
                          }
                      }
                      if (conflictAhead) break;
                 }
                 
                 // ★修正: 前方列車との間隔が不十分な場合に、正しく発車抑止(hold)を適用する
                 if (conflictAhead) { this._routineHold = true; return true; }
                 
             } else {
                 // 普通・快速・新快速「以外」（特急、貨物、回送など）の基本接近チェック
                 // 貨物・回送の要求車間距離を短くし、外側線の無駄な長距離抑止を防ぐ
                 /* ★外側線の要求間隔を 3駅 → 2駅 にした。
                    新快速が外側線を通しで走るようになり、特急が3駅ぶんの
                    間隔を要求すると外側線が捌けなくなる。 */
                 let reqDist = (this.type === "貨物" || this.type === "回送") ? UNITS_PER_STATION * 1.5 : UNITS_PER_STATION * 2;
                 let checkDist = Math.ceil(reqDist);
                 for(let k = 1; k <= checkDist; k++) {
                      let idx = this.currBlockIndex + (this.dir * k);
                      for (let tId of scanTracks) {
                          let cBlks = this.game.trackMgr.blocks[tId];
                          if (cBlks && idx >= 0 && idx < cBlks.length) {
                              let targetBlock = cBlks[idx];
                              // ★修正: 全レーンを正確にチェックし、同一方向の列車のみ検知する
                              for (let blockingTrain of targetBlock.lanes) {
                                  if (blockingTrain && blockingTrain.dir === this.dir && blockingTrain !== this) {
                                      if ((targetBlock.isStation || targetBlock.hoppoStationName) && this.findFreeLane(targetBlock) !== -1) {
                                          if (blockingTrain.getPriority() < this.getPriority()) continue;
                                      }
                                      if (k <= 2 || blockingTrain.getPriority() > this.getPriority()) {
                                          if (blockingTrain.type === this.type && tId !== this.trackId) {
                                              if (blockingTrain.stuckTime > this.stuckTime) continue;
                                              if (blockingTrain.stuckTime === this.stuckTime && this.trackId.includes("Out")) continue;
                                          }
                                          { this._routineHold = true; return true; }
                                      }
                                  }
                              }
                          }
                      }
                 }
             }

             // 3. 特殊駅・待避駅でのコントロール
              if (["普通", "快速"].includes(this.type)) {
                const currentBlock = blks[this.currBlockIndex];
                const stIdx = currentBlock.stationIdx;
                const stName = currentBlock.hoppoStationName || (stIdx >= 0 ? STATIONS[stIdx].name : "");
                if (PASSING_STATIONS.includes(stName)) {
                   
                   // ★事象①改善: 現在の線路に待避線(レーン数が2未満)が存在しない場合は、物理的に追い越し不可のため待避待ちをキャンセル
                   if (currentBlock.lanes.length > 1) {
                       let targetTypes = ["快速", "新快速", "特急", "貨物", "回送", "臨時"];
                       if (stIdx > STATION_MAP["西明石"] && stIdx < STATION_MAP["草津"]) {
                           if (this.trackId.includes("In")) {
                               targetTypes = ["快速"];
                           } else if (this.type === "快速" && this.trackId.includes("Out")) {
                               // ★事象改善1: 外線を走行する快速は、新快速から待避せず逃げ切るように対象を除外
                               targetTypes = ["特急", "貨物", "回送", "臨時"];
                           }
                       }

                       let isStrictPriorityStation = ["米原", "草津", "京都", "姫路"].includes(stName);
                       let checkDist = Math.ceil(UNITS_PER_STATION * (isStrictPriorityStation ? 5 : 3));
                       
                       let approaching = false, approachTrain = null;
                       let isSpecialOvertake = false;
                       let followers = 0;
                       let freeLanesCount = 0;
                       let myTrackFreeLanes = 0; // ★追加: 自線路の空きレーン数
                       let veryCloseHigherPriority = false; // ★追加: 至近距離に優等列車がいるか

                       let checkTracks = [this.trackId];
                       // 満線予測用
                       let approachTracks = [this.trackId];
                       // 接近列車の検知用

                       // ★事象2対応: 複々線区間（西明石〜草津）の場合のみ、In/Out両方の空きレーンを確認する
                       if (stIdx >= STATION_MAP["西明石"] && stIdx <= STATION_MAP["草津"]) {
                           let otherTrack = this.trackId.includes("In") ? this.trackId.replace("In", "Out") : this.trackId.replace("Out", "In");
                           checkTracks.push(otherTrack);
                           
                           // ★事象改善2: 別線路の優等列車を並走待避の対象にするのは、合流・主要駅に限定する
                           if (["草津", "京都", "新大阪", "大阪", "尼崎", "西明石"].includes(stName)) {
                               approachTracks.push(otherTrack);
                           }
                       }

                       // 駅の全トラックの空きレーンを正確にカウント
                       for (let tId of checkTracks) {
                           let cBlks = this.game.trackMgr.blocks[tId];
                           if (cBlks && cBlks[this.currBlockIndex]) {
                               let freeCount = cBlks[this.currBlockIndex].lanes.filter(l => l === null).length;
                               freeLanesCount += freeCount;
                               if (tId === this.trackId) {
                                   myTrackFreeLanes = freeCount; // ★追加: 自線路の空き数を取得
                               }
                           }
                       }

                       // k=0からスキャンし、同線路（および必要な合流駅の別線路）の接近列車を確認する
                       for (let k = 0; k <= checkDist; k++) {
                            let idx = this.currBlockIndex - (this.dir * k);
                            if (idx < 0) continue;
                            
                            for (let tId of approachTracks) { 
                                let cBlks = this.game.trackMgr.blocks[tId];
                                if (cBlks && idx >= 0 && idx < cBlks.length) {
                                    for (let l of cBlks[idx].lanes) {
                                        if (l && l.dir === this.dir && l !== this) {
                                            // 優等列車の接近・並走検知
                                            if (targetTypes.includes(l.type) && (l.getPriority() > this.getPriority())) {
                                                // ★超強化(予測発車): 優等列車が詰まっている場合は待避を打ち切り先行・逃げ切る
                                                if (l.stuckTime > 30) continue; 
                                                if (k >= UNITS_PER_STATION * 1.5 && (l.state === "holding" || l.stuckTime > 15)) continue;
                                                if (k >= UNITS_PER_STATION * 2.5 && l.stuckTime > 0) continue;
                                                // 尼崎は、見込みの時間の内に着く優等列車だけを待つ (js/37-amagasaki-prc.js)
                                                if (typeof amaYieldOk === "function" && !amaYieldOk(this, l, k)) continue;
                                                // 姫路より西〜西明石: 追いつかれない優等列車・回送は待たない
                                                if (!overtakeWorthWaiting(this, l, k, stName)) continue;

                                                approaching = true;
                                                if (!approachTrain) approachTrain = l;
                                                if (k <= 2) veryCloseHigherPriority = true; // ★追加: 同一駅〜手前2ブロック以内なら超接近と判定

                                                if (["特急", "新快速", "貨物"].includes(l.type)) isSpecialOvertake = true;
                                            }
                                            // 同格以下の後続列車の接近検知
                                            else if (l.getPriority() <= this.getPriority()) {
                                                // 満線デッドロック判定用の後続は「1.5駅以内」にいる場合のみカウント
                                                if (k > 0 && k <= UNITS_PER_STATION * 1.5) {
                                                    followers++;
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                       }
                       
                       // 先読みで「先行」と決めた列車は待避しない
                       if (approaching && planGo) return false;

                       // ★満線デッドロック回避の強化 (芦屋駅・大阪駅などでの内側線詰まりを解消)
                       // 自線路が満線で、優等列車が接近している場合は待避を打ち切り先行発車する
                       /* ★空きレーンがあっても、優等列車がそこへ入れない (進路・ホームの決まり) なら満線と同じ。
                            待避しても抜いてもらえず、互いに待ち合う (利用者の指摘 2026-10) */
                       let hBlockedHere = false;
                       if (approaching && approachTrain && approachTrain.trackId === this.trackId && myTrackFreeLanes > 0) {
                           const hb = (this.game.trackMgr.blocks[this.trackId] || [])[this.currBlockIndex];
                           if (hb && enterableLaneCount(approachTrain, hb) === 0 && !approachTrain.siblingPlatformEntry(hb, true)) hBlockedHere = true;
                       }
                       if (approaching && (myTrackFreeLanes === 0 || hBlockedHere)) {
                           if (Math.random() < 0.15 && this.stuckTime > 15) {
                               this.game.ui.updateBanner(`【運転整理】${stName}駅 満線デッドロック回避のため、${this.trainNo}は待避を中止し先行発車します。`, "banner-orange");
                           }
                           return false; // 抑止せず発車（逃げ切り）
                       }

                       // 全体満線時の条件も残す(念のため)
                       if (approaching && freeLanesCount === 0 && followers >= 2) {
                           if (Math.random() < 0.15 && this.stuckTime > 30) {
                               this.game.ui.updateBanner(`【運転整理】${stName}駅 満線デッドロック予測のため、${this.trainNo}は待避を中止し先行発車します。`, "banner-orange");
                           }
                           return false; // 抑止せず発車（逃げ切り）
                       }

                       // ★事象改善: 前方列車が3駅分以上先にいて、後方の優等列車が2駅以上後ろにいる場合は早期に先行発車(逃げ切り)させる
                       let forwardClearDist = 0;
                       let checkForwardMax = Math.ceil(UNITS_PER_STATION * 4.0); // 前方4駅分をスキャン
                       let myTrackBlksForScan = this.game.trackMgr.blocks[this.trackId];
                       if (myTrackBlksForScan) {
                           for (let k = 1; k <= checkForwardMax; k++) {
                               let idx = this.currBlockIndex + (this.dir * k);
                               let trainFound = false;
                               if (idx >= 0 && idx < myTrackBlksForScan.length) {
                                   for (let tId of checkTracks) {
                                       let cBlks = this.game.trackMgr.blocks[tId];
                                       if (cBlks && cBlks[idx] && cBlks[idx].lanes.some(l => l && l.dir === this.dir && l !== this)) {
                                           trainFound = true;
                                           break;
                                       }
                                   }
                               } else {
                                   break;
                               }
                               if (trainFound) break;
                               forwardClearDist++;
                           }
                       }

                       // 前方が 3駅分以上 空いており、優等列車が後方2駅以内にいない(!veryCloseHigherPriority)場合は待避をキャンセルして先行
                       if (approaching && !veryCloseHigherPriority && forwardClearDist >= Math.ceil(UNITS_PER_STATION * 3.0)) {
                           if (Math.random() < 0.15 && this.stuckTime > 15) {
                               this.game.ui.updateBanner(`【運転整理】${stName}駅 ${this.trainNo} 前方区間が十分に空いているため、優等列車の待避を早期にキャンセルし先行発車します。`, "banner-orange");
                           }
                           return false; // 抑止せず先行発車
                       }
        
                       // ★待避時間の厳格化: 優等列車を待つ上限を短縮し、無駄な待機を減らす
                       let maxWait = isStrictPriorityStation ? 360 : (isSpecialOvertake ? 240 : 180);
                       if (approaching) {
                           // ★変更: 上限時間を超えても、優等列車が至近距離(veryCloseHigherPriority)にいれば確実に待つ強力なロジック
                           if (this.stuckTime < maxWait || veryCloseHigherPriority) {
                               // ★追加: 退避予定の優等列車が遅延している場合の先行打診
                               if (!this.notifiedEvents.passSkip && this.stuckTime > 180 && !veryCloseHigherPriority) {
                                   this.notifiedEvents.passSkip = true;
                                   this.game.ui.updateBanner(`【乗務員連絡】${stName}駅で通過待ち予定ですが、特急(優等)が大幅に遅れています。このまま先行してよろしいでしょうか？（${this.trainNo}）`, "banner-blue");
                               }
                               { this._routineHold = true; return true; }
                           } else {
                               // 待機上限を超えた場合、強制的に先行する
                               if (Math.random() < 0.2) {
                                   this.game.ui.updateBanner(`【指令】${stName}駅 ${this.trainNo} 待避時間が上限を超過したため先行発車させます。`, "banner-orange");
                               }
                               return false;
                           }
                       } else {
                           // ★追加: 後続の遅れ優等列車に対する接続待ちの確認
                           if (followers > 0 && !this.notifiedEvents.connection && this.timer <= 0 && ["普通", "快速"].includes(this.type)) {
                               if (Math.random() < 0.05) {
                                   this.notifiedEvents.connection = true;
                                   this.game.ui.updateBanner(`【乗務員連絡】${stName}駅発車定刻ですが、後続の遅れ優等列車が接近しています。当駅で接続待ちを行いますか？（${this.trainNo}）`, "banner-blue");
                               }
                           }
                       }
                   } // ★事象①改善の if文 (lanes.length > 1) の閉じカッコ
                }
            }
        }
        return false;
};

/**
 * その列車が「異常で」止まっているか (後続を手前の駅で抑止・減速させる理由になるか)。
 *
 * ■ 何が起きていたか (利用者の指摘: 上りの 土山・東加古川〜御着・英賀保 の団子)
 *   以前は「5分 (減速は3分) 以上動けない列車」をすべて異常として扱い、
 *   後ろ15駅ぶんの列車を待避駅で最大30分止め、走っている列車も最大2.5倍に減速させていた。
 *   ところが止まっている列車の多くは、ふだんの待避 (新快速・貨物の通過待ち) や
 *   続行間隔の調整で待っているだけだった。その1本が3〜5分待つたびに
 *   後ろの列車が一斉に遅くなり・止まり、網干〜西明石の上りに列ができていた
 *   (実測: この抑止だけで 1日 321分)。
 * ■ 決まり
 *   ・故障 (minorTrouble)・個別の抑止 (isManuallySuspended) は、これまでどおり異常。
 *   ・長く止まっていても、ふだんの運転整理 (checkHold の _routineHold) で待っている列車は異常ではない。
 *   ・前の閉塞に同じ向きの列車がいて、その後ろに並んでいるだけの列車も異常ではない
 *     (列の先頭が異常なら、先頭のほうで見つかる)。
 */
/**
 * 手前の駅で折り返すと決めた列車が、まだ折り返し駅へ向かっているところか (js/27-operations.js の checkShortTurns)。
 * ★利用者の指摘 (2026-12): 折り返しの決まった列車まで、見合わせ区間へ入る列車と同じように
 *   手前の駅で長く抑止・徐行させていたので、折り返しが再開のころにやっと始まっていた。
 *   折り返す列車は見合わせ区間へ入らないので、見合わせのための抑止・徐行はかけない
 *   (閉塞・在線・番線の決まりだけで走らせ、着いたらすぐ折り返す)。
 */
function trainShortTurning(t) {
    return !!(t && t.shortTurnAt && t.dest === t.shortTurnAt && t.state !== "turning_back" &&
              t.state !== "finished" && t.state !== "in_depot");
}

/**
 * 見合わせ区間の手前の駅から発車してよいか。
 * ★利用者の指摘 (2026-12): 見合わせ区間へ向かう列車を駅間に長く止めない。
 *   次の駅に入る番線が無い・次の駅までの駅間に止まっている列車がいるなら、ホームのある今の駅で抑止する
 *   (発車すると駅間で止まり、客扱いも折り返しもできなくなる)。
 */
function suspensionQueueHold(t, blks) {
    let stopped = false;
    for (let k = 1; k <= UNITS_PER_STATION * 3; k++) {
        const b = blks[t.currBlockIndex + t.dir * k];
        if (!b || b.x === -1000) return false;
        // 次の駅より手前で見合わせ区間に当たる: 発車しても区間の手前の駅間で止まるだけなので、この駅で待つ
        if (t.game.trackMgr.isSuspended(t.trackId, b.index)) return true;
        if (isRealStationBlock(b)) {
            if (stopped || t.findFreeLane(b) === -1) return true;
            /* 次の駅が手前で折り返せる駅なら、折り返す列車のために番線を残す (4線以上は2本・2〜3線は1本)。
               先へ行く列車が番線を埋めると、折り返す列車が駅に入れず、駅間で再開まで待つことになる */
            const nm = blockStationName(b);
            if (b.lanes.length >= 2 && canReverseAtDir(nm, t.dir)) {
                // ここへ向かっている折り返しの列車がもっと多ければ、その本数だけ残す
                const coming = t.game.trains.filter(x => x !== t && x.dir === t.dir && x.shortTurnAt === nm && trainShortTurning(x)).length;
                if (b.lanes.filter(l => l === null).length <= Math.max(b.lanes.length >= 4 ? 2 : 1, coming)) return true;
            }
            return false;
        }
        if (b.lanes.some(l => l && l !== t && l.dir === t.dir &&
                              (l.state === "holding" || l.state === "stopped" || (l.stuckTime || 0) > 0))) stopped = true;
    }
    return false;
}

function trainStalledAbnormally(l, thresholdSec) {
    if (!l) return false;
    if (l.minorTrouble || l.isManuallySuspended) return true;
    if (!(l.stuckTime > thresholdSec)) return false;
    if (l._routineHold) return false;
    const tm = l.game && l.game.trackMgr;
    const ahead = tm && tm.blocks[l.turnbackTrack || l.trackId];
    const nb = ahead && ahead[l.currBlockIndex + l.dir];
    if (nb && nb.lanes.some(x => x && x !== l && x.dir === l.dir)) return false;
    return true;
}

/**
 * 待避駅で、後ろから来る優等列車 l を待つ意味があるか (姫路より西〜西明石の複線区間)。
 *
 * ■ 何が起きていたか (利用者の指摘)
 *   網干〜西明石の上りで、普通・快速が待避駅に着くたびに「3駅以内に優等列車がいる」
 *   というだけで数分待っていた。ところが
 *     ・快速は西明石より西で各駅に停まる。新快速も姫路より西は各駅に停まる。
 *       停まる駅が同じなら、先に出ても追いつかれない (待っても追い抜かれない)。
 *     ・回送は旅客列車より先に通す理由が無い。
 *     ・優等列車がまだ遠ければ、先に出て次の待避駅で待てば足りる。
 *   待っている間に後ろの普通・快速が詰まり、英賀保・加古川・宝殿・大久保で
 *   列車が団子になっていた (実測: 待避の抑止が 1日 881分)。
 * ■ 決まり
 *   自分が今すぐ発車して「次の待避駅」に着くまでに、優等列車が追いつく (自分の後ろの
 *   閉塞まで迫る) ときだけ待つ。所要は 1閉塞の走行時間 (BLOCK_RUN_SEC) と、
 *   途中で停まる駅の停車時間から見積もる。
 *   複々線 (西明石より東) や他の線区は、これまでの判定のまま (true を返す)。
 */
/**
 * 西明石より西の複線 (外側線) の駅か。西明石そのものは、下りの発車 (複線へ出る) だけを含める
 * (西明石の下りは内側線の番線から外側線へ出る列車もいるので、線路は Down_In / Down_Out のどちらでもよい)。
 */
function westDoubleTrack(t, stName) {
    const here = STATION_MAP[stName];
    if (here === undefined || !STATIONS[here] || STATIONS[here].name !== stName) return false;
    const nishi = STATION_MAP["西明石"];
    if (here === nishi) return t.dir === -1 && /^Down_(Out|In)$/.test(t.turnbackTrack || t.trackId);
    return here < nishi && /^(Up|Down)_Out$/.test(t.trackId);
}

/** 複々線ではない (追い抜きの線を持たない) 分岐線の線路か */
function doubleTrackOnly(trackId) {
    return isBranchTrack(trackId);
}

/**
 * その列車がその駅のブロックで入れる番線の数。move() と同じ選び方 (findFreeLane) で数える。
 * ★以前の先読みは「空いているレーンの数」だけを見ていたので、進路がつながっていない・ホームの無い番線まで
 *   数えていた。「入れるつもりで待避したのに入れない」形の詰まりになっていた (利用者の指摘 2026-10)。
 *   freed … 在線していても先に出ていく列車 (Set)。その番線は空きとして数える
 */
function enterableLaneCount(t, block, freed) {
    if (!t || !block || typeof t.findFreeLane !== "function") return 0;
    const fake = Object.create(block);
    fake.lanes = block.lanes.map(x => (x && freed && freed.has(x)) ? null : x);
    let n = 0;
    for (let g = 0; g < fake.lanes.length; g++) {
        const l = t.findFreeLane(fake);
        if (l < 0 || fake.lanes[l] !== null) break;
        fake.lanes[l] = t;
        n++;
    }
    return n;
}

function overtakeWorthWaiting(t, l, k, stName) {
    // 停車駅がほとんど同じなら待っても得が無い (js/38c-dispatch-rules.js。利用者の指摘 ③)
    if (typeof stopPatternSimilar === "function" && stopPatternSimilar(t, l)) return false;
    /* ★複線だけの分岐線 (湖西線・JR宝塚線・JR東西線・赤穂線) では回送を待たない (2026-10。湖西線の夜、
         入区の回送を堅田・近江舞子で待って普通が長く止まっていた) */
    if (l.type === "回送" && doubleTrackOnly(t.trackId)) return false;
    /* ★待ちの上限 (2026-10)。優等列車がここへ着くまで6分を超える見込み、または自分がもう7分以上待っていて
         優等列車がまだ駅の手前2閉塞より遠いときは待たない (湖西線の堅田で、遅れた新快速を11分待っていた) */
    {
        const runL0 = BLOCK_RUN_SEC[l.type] || BLOCK_RUN_SEC["普通"];
        const wait0 = (["stopped", "holding", "waiting_start"].indexOf(l.state) >= 0) ? Math.max(0, l.timer || 0) : 0;
        if (k * runL0 + wait0 > 360) return false;
        if ((t.stuckTime || 0) > 420 && k > 2) return false;
    }
    /* ★西明石の下りの発車も含める (以前は西明石では必ず待っていた。利用者の指摘 ③ 2026-10) */
    if (!westDoubleTrack(t, stName)) return true;
    const here = STATION_MAP[stName];
    const nishi = STATION_MAP["西明石"];
    if (l.type === "回送") return false;
    const blks = t.game.trackMgr.blocks[t.dir === -1 ? "Down_Out" : "Up_Out"];
    if (!blks) return true;
    const runT = BLOCK_RUN_SEC[t.type] || BLOCK_RUN_SEC["普通"];
    const runL = BLOCK_RUN_SEC[l.type] || BLOCK_RUN_SEC["普通"];
    const stops = (tr, st) => tr.passengerStopsAt(st.name);   // 回送・貨物は停まらない
    // 優等列車がここへ着くまで
    let tl = k * runL;
    if (l.state === "stopped" && l.timer > 0) tl += l.timer;
    if (k > 0 && stops(l, STATIONS[here])) tl += STATIONS[here].stopTime || 60;
    let tt = 0;
    for (let j = 1; j <= 10; j++) {
        const s = here + t.dir * j;
        if (s < 0 || s >= STATIONS.length) return true;
        const st = STATIONS[s];
        const b = blks[s * UNITS_PER_STATION];
        if (!b || b.x === -1000) return true;
        tt += UNITS_PER_STATION * runT;
        tl += UNITS_PER_STATION * runL;
        const isPass = s >= nishi || PASSING_STATIONS.indexOf(st.name) >= 0;
        if (isPass || st.name === t.dest) {
            // 自分が次の待避駅に入る前に、優等列車が2閉塞の内まで迫るなら待つ
            return tl < tt + 2 * runL;
        }
        if (stops(t, st)) tt += st.stopTime || 60;
        if (stops(l, st)) tl += st.stopTime || 60;
    }
    return true;
}

/**
 * 単線区間 (js/03-stations.js の SINGLE_TRACK_UNITS) へ入れないか。
 *
 * 区間の外から区間へ入ろうとするときだけ見る (区間の中を進むのは閉塞どおり)。
 *   1. 区間に自分以外の列車がいれば入らない (一閉塞一列車)
 *   2. 区間の先の交換駅に、自分の向きで入れる番線の空きが無ければ入らない
 *      (区間の中で待たされると、交換駅で向かい合う列車と
 *       互いの空きを待つ形の詰まりになるため)
 */
Train.prototype.singleTrackBlocked = function (nextIdx, trackIdAhead) {
    const tid = trackIdAhead || this.trackId;
    const u = singleUnitAt(tid, nextIdx);
    if (!u) return false;
    /* もう区間の中。★今いる線路 (this.trackId) で見る。進む先の線路 (tid) で見ると、木津で大和路線 (Yamatoji_Up) から
       学研都市線 (Tozai_Down) へ向きを変えて入る列車が、大和路線の平城山方のブロック番号が学研都市線の区間 (祝園〜木津) の
       番号と重なるため「もう区間の中」とみなされ、祝園から木津へ向かう列車と単線の上で向かい合っていた (2026-12 奈良線の点検) */
    /* ただし区間に含めた終点の駅 (hiInside の木津) から区間へ出るときは、区間の中 (その駅を除く) に
       向かってくる列車が居ないかを見る (木津には大和路線側から入ってくる列車もあり、区間へ入るときの見張りを通っていない) */
    const r = singleUnitBlockRange(u);
    const hiIdx = u.hiInside ? STATION_MAP[u.hi] * UNITS_PER_STATION : -1;
    const atHiEnd = hiIdx >= 0 && this.currBlockIndex === hiIdx && nextIdx !== hiIdx;
    /* ★この2つの直しは木津 (学研都市線の区間) のためのもの。ほかの区間 (草津線・羽衣線) は以前どおり進む先の線路で見る
         (広げると草津線の行き違いで試しの列車が動けなくなった。2026-12) */
    const kizuUnit = /^Tozai_/.test(u.up);
    const inside = kizuUnit ? (!atHiEnd && singleUnitAt(this.trackId, this.currBlockIndex) === u)
                            : (singleUnitAt(tid, this.currBlockIndex) === u);
    if (inside) return false;
    const tm = this.game.trackMgr;
    const blks = tm.blocks[u.up];
    for (let i = r[0]; i <= r[1]; i++) {
        if (kizuUnit && atHiEnd && i === hiIdx) continue;
        const b = blks[i];
        if (b && b.x !== -1000 && b.lanes.some(l => l && l !== this)) return true;
    }
    // 区間の先の交換駅 (終点が区間の中にあるときは折り返して戻るので見ない)
    const farName = (this.dir === 1) ? (STATION_MAP[u.hi] > STATION_MAP[u.lo] ? u.hi : u.lo)
                                     : (STATION_MAP[u.hi] > STATION_MAP[u.lo] ? u.lo : u.hi);
    if (u.hiInside && farName === u.hi) return false;
    // 行先が区間の中の駅 (同志社前など) なら、そこで折り返して戻るので先は見ない
    const dIdx = STATION_MAP[this.dest];
    const lo = Math.min(STATION_MAP[u.lo], STATION_MAP[u.hi]), hi = Math.max(STATION_MAP[u.lo], STATION_MAP[u.hi]);
    if (dIdx !== undefined && dIdx > lo && dIdx < hi) return false;
    const fb = stationBlockOn(this.game, tid, farName);
    if (fb && this.findFreeLane(fb) === -1) return true;
    return false;
};

/**
 * ★列車を新しく線路に出すときの安全確認 (生成・出区・引上線からホームへ戻る)。
 *
 * 学研都市線で、木津へ向かって単線区間 (祝園〜木津) を走っている列車がいるのに、
 * 木津の1線しかない番線へ新しい回送が生成され、単線の上で向かい合った (正面衝突)。
 * 生成の判定が「その番線が空いているか」しか見ていなかったため。
 * 列車を線路に出す所はすべてここを通し、次のどれかに当たれば出さずに待たせる。
 *   1. その番線の枠がふさがっている
 *   2. その駅が単線区間の中にあり、区間にほかの列車が居る (一閉塞一列車)
 *   3. 出す列車の行く手から、その駅の同じ番線の組へ向かってくる列車
 *      (SPAWN_GUARD_BLOCKS 以内) の数が、出したあとに残る空き番線の数より多い
 *      (向かってくる列車の入る番線を取ってしまい、向かい合って動けなくなる)。
 *      同じ向きで後ろから来る列車は、番線が空くまで場内で待つだけなので数えない
 *      (数えると尼崎・姫路などの出区が何時間も止まる)。
 * 当たったときは理由の文字列、無ければ null を返す。
 *
 *   block … 出す駅のブロック / trackId … その線路 / lane … 出す番線 / self … 出す列車
 *   dir   … 出す列車が進む向き (省略すると self.dir)
 */
const SPAWN_GUARD_BLOCKS = UNITS_PER_STATION * 2;     // 2駅ぶん手前まで見る
function spawnConflict(game, trackId, block, lane, self, dir) {
    dir = dir || (self && self.dir) || 0;
    if (!block || block.x === -1000) return "線路が無い";
    if (lane < 0 || lane >= block.lanes.length) return "番線が無い";
    const occ = block.lanes[lane];
    if (occ !== null && occ !== self) return "番線に列車が居る";
    const tm = game.trackMgr;
    const u = singleUnitAt(trackId, block.index);
    if (u) {
        const ub = tm.blocks[u.up], r = singleUnitBlockRange(u);
        for (let i = r[0]; i <= r[1]; i++) {
            const b = ub && ub[i];
            if (b && b.x !== -1000 && b.lanes.some(l => l && l !== self)) return "単線区間 (" + u.id + ") に列車が居る";
        }
    }
    let free = 0;
    for (let l = 0; l < block.lanes.length; l++) if (l !== lane && block.lanes[l] === null) free++;
    let approaching = 0;
    for (const t of game.trains) {
        if (t === self || t.state === "finished" || t.state === "in_depot" || t.state === "initializing") continue;
        if (!(t.currBlockIndex >= 0) || !t.dir || t.dir === dir) continue;
        const d = (block.index - t.currBlockIndex) * t.dir;
        if (d <= 0 || d > SPAWN_GUARD_BLOCKS) continue;
        // 同じ番線の組へ入ってくる線路の上か (上下で番線を共有する終点の木津などを含む)
        const tb = tm.blocks[t.trackId];
        const there = tb && tb[block.index];
        if (!there || there.lanes !== block.lanes) continue;
        // 手前の駅止まりの列車は来ない
        const di = STATION_MAP[t.dest];
        if (di !== undefined) {
            const dd = (di * UNITS_PER_STATION - t.currBlockIndex) * t.dir;
            if (dd >= 0 && dd < d) continue;
        }
        approaching++;
    }
    if (approaching > free) return "向かってくる列車 " + approaching + " 本の入る番線が無くなる";
    return null;
}
/** 生成・出区を見合わせた回数 (検証用。tools/check_spawn_safety.js) */
function noteSpawnGuard(game, kind) {
    game.spawnGuardStats = game.spawnGuardStats || {};
    game.spawnGuardStats[kind] = (game.spawnGuardStats[kind] || 0) + 1;
}

/**
 * 進路のつながっている番線から空きを1つ選ぶ (到着・発車の別を指定)。
 *
 * ★番線を直に 0..n や n..0 と走査している所が何か所もあり、
 *   そこでは進路の制限 (js/03-stations.js の STATION_ROUTES) が
 *   効いていなかった。実測では、尼崎の上り内側線に居るはずのない
 *   9番・8番の列車が現れていた。ここを通すようにする。
 *
 *   block  … 駅のブロック
 *   trackId… その列車が乗っている (乗ろうとしている) 線路
 *   mode   … "arrive" 到着 / "depart" 発車
 *   type   … 種別 (番線の使い分けに使う)
 *   hour   … 時刻 (同上)
 *   outer  … true なら外側 (番号の大きいレーン) から探す
 */
function pickRouteLane(block, stName, trackId, mode, type, hour, outer) {
    const pref = stationPreferredLanes(stName, trackId, type, hour, mode);
    if (pref && pref.length) {
        const list = outer ? pref.slice().reverse() : pref;
        for (const l of list) {
            if (l < block.lanes.length && block.lanes[l] === null) return l;
        }
        return -1;                     // つながっている番線が全部埋まっている
    }
    // 制限の書かれていない駅は、これまでどおりの探し方
    if (outer) {
        for (let l = block.lanes.length - 1; l >= 0; l--) if (block.lanes[l] === null) return l;
    } else {
        for (let l = 0; l < block.lanes.length; l++) if (block.lanes[l] === null) return l;
    }
    return -1;
}

/**
 * 空いている着発線を選ぶ。
 *
 *   block   … 入る駅のブロック
 *   toTrack … そこから出ていく線路 (合流駅で線路が変わる場合)。
 *             ★尼崎のように線路ごとに使える番線が決まっている駅では、
 *               「入ってくる線路から入れる番線」と
 *               「出ていく線路へ出られる番線」の両方を満たす必要がある。
 *               例: JR宝塚線から来て上り内側線へ抜ける列車は
 *                   到着 9/8/7/6 ∩ 発車 6/5 = 6番 しか使えない。
 *               ここを見ていなかったため、上り内側線に 9番・8番の列車が
 *               現れていた (tools/check_routes.js で検出)。
 */
Train.prototype.findFreeLane = function (block, toTrack) {
        if (!block.isStation && !block.hoppoStationName) return (block.lanes[0]===null) ? 0 : -1;
        // 貨物ターミナルの着発線は、線の種類 (着発・E&S・荷役・留置) で選ぶ (js/34-freight-terminals.js)
        if (block.freightTerminal) return freightTerminalLaneFor(block, this.freightTerminalIntent(block.freightTerminal));
        let stName = block.hoppoStationName || STATIONS[block.stationIdx].name;
        
        /* ★指令の着発番線変更はここでは扱わない。
           以前はここで予約のレーン番号を「どの線路のブロックか」を見ずに返し、
           しかも発車判定の見込み (checkHold) から呼ばれた時点で予約を「済み」に
           していた。指定の線路・レーンへの進入は move() / checkHold() が
           reservedEntry() を通して行う。 */

        /* ------------------------------------------------ 進路の制限にしたがう

           ★駅ごとに「どの線路からどの番線へ入れるか」が決まっている
             (js/03-stations.js の STATION_ROUTES)。
             以前は尼崎だけレーン番号を決め打ちした表を持ち、ほかの駅では
             「その線路のレーンならどれでも」という扱いだった。
             そのためつながっていない番線に入る列車が出ていた。
             進路がつながっている番線に限り、そのうえで種別・時間帯ごとの
             使い分け (STATION_PLATFORM_USE) の順に空きを探す。 */
        {
            const hour = (this.game.currentTime / 3600) % 24;
            let pref = stationPreferredLanes(stName, this.trackId, this.type, hour, "arrive");
            if (toTrack && toTrack !== this.trackId) {
                const out = stationRouteLanes(stName, toTrack, "depart");
                if (out) {
                    const both = (pref || out).filter(l => out.indexOf(l) >= 0);
                    /* 両方を満たす番線が無い駅では、出ていく側を優先する
                       (そこから出られない番線に入れても発車できない) */
                    pref = both.length ? both : out;
                }
            }
            if (pref && pref.length) {
                for (const l of pref) {
                    if (l < block.lanes.length && block.lanes[l] === null) return l;
                }
                /* 進路がつながっている番線が全部埋まっている。
                   つながっていない番線へ勝手に入れてはいけないので、待つ。 */
                return -1;
            }
        }

        const isFreight = ["貨物", "回送", "臨時"].includes(this.type);
        if (stName === "向日町操") {
            /* 車両所 (京都支所) に出入りする列車だけが着発線 (外側の線) を使い、
               ほかの列車は本線 (0番目のレーン) を通る */
            if (this.startName==="向日町操"||this.dest==="向日町操") {
                for(let l=block.lanes.length-1; l>=0; l--) if(block.lanes[l]===null) return l;
                return -1;
            } else return (block.lanes[0]===null) ? 0 : -1;
        }

        if (isFreight) {
            if (["ひめじ別所", "鷹取", "西大路", "向日町", "吹田貨", "京都", "姫路", "西明石", "大阪", "尼崎", "加古川"].includes(stName)) {
                for(let l=block.lanes.length-1; l>=0; l--) if(block.lanes[l]===null) return l;
                return -1;
            } else {
                // デフォルト: 0番レーン(本線)を優先するが、塞がっていれば他の空きレーンを使って通過(追い越し)する
                for (let l = 0; l < block.lanes.length; l++) {
                    if (block.lanes[l] === null) return l;
                }
                return -1;
            }
        }

        // ★改善: 待避線を優先するのは「普通」だけに変更（快速は本線を優先させる）
        if (this.type === "普通") {
            if (PASSING_STATIONS.includes(stName)) {
                for(let l=block.lanes.length-1; l>=0; l--) {
                   if(block.lanes[l]===null) return l;
                }
                return -1;
            }
        }

        // デフォルト処理: 上記以外の列車（快速・新快速・特急など）は、
        // 0番レーン（本線）から順に空いているレーンを探す
        for (let l = 0; l < block.lanes.length; l++) {
            if (block.lanes[l] === null) return l;
        }
        return -1;
};

/* ================================================================== 着発番線の変更 (指令)

   ■ 何が壊れていたか
     指令パッドの「着発番線変更」は予約を記録するだけで、ほとんど効いていなかった。
       1. 予約の番線番号を「どの線路のブロックか」を見ずに当てていた。
          上り内側線を走る列車に「上り外側線の 0番目」を予約すると、
          上り内側線の 0番目のレーンに入ってしまう。そのレーンが無い線路では
          番線が永久に「空いていない」扱いになり、列車が駅の手前で止まり続けた。
       2. 予約の「済み」の印を、発車判定の見込み (checkHold) の中で付けていた。
          実際に入る前に予約が消えるので、指定の番線に入らないことがあった。
       3. 駅に着いてから線路を移すだけで、指定したレーンを見ていなかった。
          そのうえ移ったあとも予約が残り、毎回転線を試し続けていた。
       4. 向きの違う線路・その列車が通らない駅・通過済みの駅も予約できてしまった。

   ■ どう直したか
     予約は「その駅のその線路のそのレーン」として持ち、
       ・入れるかを予約のときに確かめる (向き・通過済み・配線の進路・レーンの有無)
       ・駅へ進入するときに、指定の線路・レーンへ入れる (move / checkHold)
       ・すでにその駅に居るなら、その場で構内の転線をする
       ・指定の番線がふさがっているあいだは手前で待つ。5分空かないときは
         予約を取りやめて通常の番線に入れる (待ち続けて線区を止めない)
       ・結果 (完了 / 取りやめ) は運転指令の記録に残す
     という形にした。 */

const TRACK_RES_WAIT = 300;     // 指定の番線が空くのを待つ上限 [秒]

/** 駅の、その線路のブロック (無ければ null) */
function stationBlockOn(game, trackId, stName) {
    const blks = game.trackMgr.blocks[trackId];
    if (!blks) return null;
    return blks.find(b => b.x !== -1000 && (b.isStation || b.hoppoStationName) &&
                          blockStationName(b) === stName) || null;
}

/** 線路の呼び名 (画面に出す) */
function trackLabelOf(trackId) {
    const t = (typeof TRACKS !== "undefined") ? TRACKS.find(x => x.id === trackId) : null;
    return t ? t.label : trackId;
}

/**
 * 着発番線の変更を予約できるかを確かめる。
 *   { ok: true, block, label } / { ok: false, msg }
 */
function trackChangeCheck(game, t, stName, trackId, lane) {
    if (!t) return { ok: false, msg: "対象の列車が見つかりません。" };
    if (t.state === "in_depot" || t.state === "finished") {
        return { ok: false, msg: "留置中・運用を終えた列車の番線は変更できません。" };
    }
    if (!stName || !trackId) return { ok: false, msg: "駅と番線を選んでください。" };
    const sb = stationBlockOn(game, trackId, stName);
    if (!sb) return { ok: false, msg: `${trackLabelOf(trackId)}には${stName}駅の番線がありません。` };
    if (!(lane >= 0 && lane < sb.lanes.length)) return { ok: false, msg: "その番線はありません。" };
    const label = displayPlatformLabel(stName, trackId, lane);
    const text = label ? platformText(label) : ("第" + (lane + 1) + "線");
    // 客扱いをする駅では、ホームの無い線 (通過線・側線) は選べない
    if (!laneHasPlatform(stName, trackId, lane) && typeof t.passengerStopsAt === "function" && t.passengerStopsAt(stName)) {
        return { ok: false, msg: `${stName}駅の${text}はホームの無い線です。${t.trainNo} はこの駅で客扱いをするので入れられません。` };
    }

    // 向き (上り列車は上りの線路、下り列車は下りの線路)
    // ★終着列車は、到着する側に渡り線がある駅なら反対側の着発線にも入れる
    const td = trackDirOf(trackId);
    if (td && td !== t.dir && !crossArrivalAllowed(t, stName, trackId)) {
        return { ok: false, msg: `${t.trainNo} は${t.dir === 1 ? "上り" : "下り"}列車です。` +
                                 `${td === 1 ? "上り" : "下り"}線の${text}には入れません。` };
    }
    // その駅がこれから通る (または今いる) 駅か
    const d = (sb.index - t.currBlockIndex) * t.dir;
    if (d < 0) return { ok: false, msg: `${t.trainNo} はすでに${stName}駅を通り過ぎています。` };
    const blks = game.trackMgr.blocks[t.trackId];
    if (blks) {
        const endName = lineEndForBeyond(t.dest, t.trackId) || t.dest;
        const destB = blks.find(b => b.x !== -1000 && (b.isStation || b.hoppoStationName) &&
                                     blockStationName(b) === endName);
        if (destB && (destB.index - t.currBlockIndex) * t.dir >= 0 &&
            (destB.index - sb.index) * t.dir < 0) {
            return { ok: false, msg: `${t.trainNo} は${t.dest}止まりのため、${stName}駅へは行きません。` };
        }
        // いまの線路からその駅へたどれるか (線区が違えばその駅は通らない)
        const own = blks[sb.index];
        const shared = STATION_SHARED_LANES[stName];
        if (!shared && (!own || own.x === -1000 || blockStationName(own) !== stName)) {
            return { ok: false, msg: `${t.trainNo} の走る線路は${stName}駅を通りません。` };
        }
    }
    /* 行き止まりの折返線 (甲子園口の2番) は、その駅で折り返す列車だけ (入ると前へ出られない) */
    if (isStubLane(stName, trackId, lane) && !trainEndsAt(t, stName)) {
        return { ok: false, msg: `${stName}駅の${text}は行き止まりの折返線です。${t.trainNo} は${stName}止まりではないので入れられません` +
                                 `（行先を${stName}に変えると選べます）。` };
    }
    /* 配線の進路。その線路から入れない番線 (尼崎の宝塚線から1番 など) は断る。
       ★以前は「入ってくる線路のレーン番号」と「指定の線路のレーン番号」を取り違えて比べていた。
         甲子園口では下り外 (下外 = レーン0) から来る列車に、下り内のレーン0 (1番) が「入れる」、
         レーン1 (2番 = 折返線) が「入れない」と出ていた。番線の名前で比べるように直し、
         手前の渡り線のある駅で外側線⇔内側線を移れば入れる番線 (下り外から来る列車の1番・2番) も選べるようにした。 */
    const plan = trackChangeArrival(game, t, stName, trackId, lane);
    if (!plan.ok) {
        const ok = (stationRouteLanes(stName, t.trackId, "arrive") || [])
            .map(l => platformText(platformLabelOf(stName, t.trackId, l))).join("・");
        return { ok: false, msg: `${stName}駅の配線では、${trackLabelOf(t.trackId)}から${text}へは進入できません` +
                                 (plan.why ? `（${plan.why}）` : "") + "。" + (ok ? `（入れるのは ${ok}）` : "") };
    }
    const viaText = plan.via ? `（${plan.via}で${trackLabelOf(plan.arriveTrack)}へ移ります）` : "";
    return { ok: true, block: sb, label: text, arriveTrack: plan.arriveTrack, via: plan.via, viaText: viaText };
}

/** その列車がその駅で運転を終える (折り返す) か */
function trainEndsAt(t, stName) {
    if (!t || !stName) return false;
    if (t.dest === stName || lineEndForBeyond(t.dest, t.trackId) === stName) return true;
    return !!(t.serviceChange && t.serviceChange.at === stName);
}

/**
 * (駅, 入ってくる線路) から、(指定の線路, レーン) の番線へ進入できるか。
 * STATION_ROUTES の arrive は「入ってくる線路 → 入れる番線の名前」なので、番線の名前で比べる。
 */
function routeArriveAllows(stName, inTrack, targetTrack, lane) {
    const def = STATION_ROUTES[stName] && STATION_ROUTES[stName].arrive;
    const labels = def ? def[inTrack] : null;
    if (labels) return labels.indexOf(platformLabelOf(stName, targetTrack, lane)) >= 0;
    if (inTrack === targetTrack) return canArriveAt(stName, targetTrack, lane);
    /* 複々線の外側線⇔内側線 (同じ向き) は、その駅ののどに渡り線があるときだけ (番線を共有する駅は共有の決まりで) */
    const quad = /^(Up|Down)_(In|Out)$/;
    if (quad.test(inTrack) && quad.test(targetTrack) && trackDirOf(inTrack) === trackDirOf(targetTrack) &&
        !STATION_SHARED_LANES[stName] && SWITCHABLE_STATIONS.indexOf(stName) < 0) return false;
    return canArriveAt(stName, targetTrack, lane);
}

/**
 * 着発番線変更で、その番線へどの線路から入るか。
 *   { ok: true, arriveTrack, via } … via は手前で外側線⇔内側線を移る駅 (要らなければ null)
 *   { ok: false, why }
 * 自分の線路から入れなければ、同じ向きのもう1本の線路 (外側線⇔内側線) から入れるかを見て、
 * 手前に渡り線のある駅 (SWITCHABLE_STATIONS) があれば、そこで移る予定にする。
 *   例) 下り外を走る新快速を甲子園口止まりにしたとき … 尼崎で下り内へ移れば 1番・2番 (折返線) に入れる
 */
function trackChangeArrival(game, t, stName, trackId, lane) {
    const own = t.trackId;
    if (routeArriveAllows(stName, own, trackId, lane)) return { ok: true, arriveTrack: own, via: null };
    const quad = /^(Up|Down)_(In|Out)$/;
    if (!quad.test(own) || !quad.test(trackId) || trackDirOf(own) !== trackDirOf(trackId)) return { ok: false, why: "" };
    const sib = own.indexOf("In") >= 0 ? own.replace("In", "Out") : own.replace("Out", "In");
    if (!routeArriveAllows(stName, sib, trackId, lane)) return { ok: false, why: "" };
    const via = trackSwitchStationBefore(game, t, stName, sib);
    if (!via) return { ok: false, why: `手前に${trackLabelOf(sib)}へ移れる渡り線のある駅がありません` };
    return { ok: true, arriveTrack: sib, via: via };
}

/** その駅の手前 (いまの駅を含む) で、同じ向きのもう1本の線路 (sib) へ移れる最後の駅。無ければ null */
function trackSwitchStationBefore(game, t, stName, sib) {
    const names = trainStationsAhead(game, t, 40);
    const end = names.indexOf(stName);
    if (end <= 0) return null;
    let found = null, stopAt = null;
    for (let i = 0; i < end; i++) {
        const n = names[i];
        if (SWITCHABLE_STATIONS.indexOf(n) < 0 || !innerTrackExists(STATION_MAP[n])) continue;
        // 複々線の端 (西明石・草津) は発車のときに内外を振り分けるので、ここでは使わない
        if (n === "西明石" || n === "草津") continue;
        if (!stationBlockOn(game, sib, n)) continue;
        found = n;
        // 停車する駅で移るほうがよい (停車中に構内で移れる)
        if (typeof t.passengerStopsAt !== "function" || t.passengerStopsAt(n)) stopAt = n;
    }
    return stopAt || found;
}

/**
 * その列車が、その駅の反対方向の着発線へ入ってよいか。
 * その駅止まりで、到着する側ののどに上下をつなぐ渡り線があるときだけ。
 */
function crossArrivalAllowed(t, stName, trackId) {
    if (!t || t.dest !== stName) return false;
    if (["普通", "快速", "新快速", "回送"].indexOf(t.type) < 0) return false;
    return canCrossArriveAt(stName, t.dir);
}

/**
 * 指令パッドに出す番線の候補。
 *   [{ value: "trackId,lane", text, disabled, note }]
 * 列車を選んでいれば、その列車が入れない番線は理由つきで選べなくする。
 */
function trackChangeCandidates(game, t, stName) {
    const out = [];
    if (!stName) return out;
    const seen = {};
    const tracks = (typeof TRACKS !== "undefined") ? TRACKS.map(x => x.id) : [];
    tracks.forEach(tid => {
        if (tid.indexOf("Hoppo") >= 0) return;
        const sb = stationBlockOn(game, tid, stName);
        if (!sb) return;
        sb.lanes.forEach((occ, li) => {
            const lbl = displayPlatformLabel(stName, tid, li);
            const text = lbl ? platformText(lbl) : ("第" + (li + 1) + "線");
            // 尼崎のように番線を共有する駅は、同じ番線を1つにまとめる
            const key = (STATION_SHARED_LANES[stName] === "all") ? ("all|" + lbl)
                      : STATION_SHARED_LANES[stName] ? (trackDirOf(tid) + "|" + lbl) : (tid + "|" + li);
            if (seen[key]) return;
            const ck = t ? trackChangeCheck(game, t, stName, tid, li) : { ok: true };
            // 共有の駅は、その列車が入れる線路の組み合わせを探す
            if (t && !ck.ok && STATION_SHARED_LANES[stName]) return;
            seen[key] = true;
            const plat = isPlatformLane(stName, tid, li);
            const occText = occ ? ` [在線 ${occ.trainNo || "回送"}]` : "";
            out.push({
                value: tid + "," + li,
                text: `${trackLabelOf(tid)} ${text}${plat ? "" : "(側線)"}${ck.ok && ck.via ? ` (${ck.via}で転線)` : ""}${occText}`,
                disabled: !ck.ok, note: ck.ok ? (ck.viaText || "") : ck.msg
            });
        });
    });
    return out;
}

/** その列車がこれから通る駅 (今いる駅を含む)。番線変更の駅の候補に使う */
function trainStationsAhead(game, t, maxN) {
    const out = [];
    const blks = t ? game.trackMgr.blocks[t.trackId] : null;
    if (!blks) return out;
    for (let i = t.currBlockIndex; i >= 0 && i < blks.length && out.length < (maxN || 20); i += t.dir) {
        const b = blks[i];
        if (!b || b.x === -1000) break;
        if (!isRealStationBlock(b)) continue;
        const n = blockStationName(b);
        if (n && out.indexOf(n) < 0) out.push(n);
        if (n === t.dest) break;
    }
    return out;
}

/** 予約を取りやめる (理由を記録に残す) */
Train.prototype.failReservation = function (reason) {
    const r = this.trackChangeReservation;
    if (!r || r.status !== "pending") return;
    r.status = "failed";
    r.note = reason;
    this.game.ui.updateBanner(
        `【運転整理】${this.trainNo} の${r.stationName}駅 ${r.label || ""}への着発番線変更は、` +
        `${reason}ため取りやめ、通常の番線へ入れます。`, "banner-orange");
};

/** 予約どおりに入れたときの後始末 */
Train.prototype.completeReservation = function (how) {
    const r = this.trackChangeReservation;
    if (!r || r.status !== "pending") return;
    r.status = "done";
    r.doneAt = this.game.currentTime;
    this.game.ui.updateBanner(
        `【指令】${this.trainNo} は${r.stationName}駅 ${r.label || ""}に${how || "進入しました"}（着発番線変更）。`,
        "banner-orange");
};

/**
 * 次のブロックが予約の駅なら、指定の線路・レーンを返す。
 *   { trackId, block, lane, free } / null (予約が当てはまらない)
 * 指定の番線がふさがったまま待ちの上限を過ぎたら、予約を取りやめて null を返す。
 */
/* ★予約が古くなっていないか・いまの線路から入れるかを、使う前に確かめ直す (2026-10)。
     指令連絡の自動処理で付いた予約が、その駅へ着かないまま列車が折り返して3時間後に戻ってきたときに使われ、
     進路のつながっていない番線 (京都の上り内側線) に入っていた。30分たっても使われない予約は取りやめる。 */
/* ★30分では、遠くの駅 (岸辺から甲子園口など) の番線を予約すると着く前に取りやめになっていた。
     折り返して戻ってくる場合は「予約したときから向きが変わった」で取りやめるので、時間の上限は2時間にした。 */
const TRACK_RES_STALE = 7200;
Train.prototype.reservationStale = function (r) {
    if (r.setDir && this.dir !== r.setDir && this.state !== "turning_back") { this.failReservation("列車の向きが変わった"); return true; }
    if (this.game.currentTime - (r.setAt || 0) > TRACK_RES_STALE) { this.failReservation("時間がたち、状況が変わった"); return true; }
    /* 手前の駅で外側線⇔内側線を移る予約 (r.arriveTrack) は、移るまではその線路から入れるかを見る。
       移れないまま予約の駅の手前まで来たときは reservedEntry が取りやめる。 */
    const inTrack = (r.arriveTrack && this.trackId !== r.arriveTrack && trackDirOf(r.arriveTrack) === this.dir) ? r.arriveTrack : this.trackId;
    if (!routeArriveAllows(r.stationName, inTrack, r.targetTrackId, r.targetLane)) { this.failReservation("いまの線路からは進路が構成できない"); return true; }
    return false;
};

/**
 * 予約で、手前の駅で外側線⇔内側線を移る区間か (js/24-service-rules.js の serviceTrackIdAt が使う)。
 * 移る駅から予約の駅までは、走る線路を予約の線路 (r.arriveTrack) にする。
 * 予約の駅に着いたあと (済み) も、その駅に居るあいだは指定の線路のまま。
 * 戻り値 線路ID / null
 */
/**
 * 手前の駅で外側線⇔内側線を移る予約 (r.viaStation / r.arriveTrack) を進める (checkHold から呼ぶ)。
 * 移る駅から予約の駅の手前までの駅に居るあいだに、予約の線路へ移る。
 * 移る駅 (via) で移れないときは、そこで待つ (5分で取りやめて、ふだんの番線に入れる)。
 * 戻り値 true = このTickは発車しない
 */
Train.prototype.viaSwitchHold = function () {
    const r = this.trackChangeReservation;
    if (!r || r.status !== "pending" || !r.arriveTrack || !r.viaStation || this.trackId === r.arriveTrack) return false;
    if (trackDirOf(r.arriveTrack) !== this.dir) return false;
    const blks = this.game.trackMgr.blocks[this.trackId];
    const cb = blks ? blks[this.currBlockIndex] : null;
    if (!isRealStationBlock(cb)) return false;
    const here = blockStationName(cb);
    const hi = STATION_MAP[here], via = STATION_MAP[r.viaStation], tgt = STATION_MAP[r.stationName];
    if (hi === undefined || via === undefined || tgt === undefined) return false;
    if (!((hi - via) * this.dir >= 0 && (tgt - hi) * this.dir > 0)) return false;
    if (this.attemptTrackSwitch(r.arriveTrack, 20, true)) { r.viaWaitSince = null; return true; }
    if (here !== r.viaStation) return false;
    if (r.viaWaitSince === undefined || r.viaWaitSince === null) r.viaWaitSince = this.game.currentTime;
    if (this.game.currentTime - r.viaWaitSince >= TRACK_RES_WAIT) {
        this.failReservation(`${r.viaStation}で${trackLabelOf(r.arriveTrack)}の番線が5分以上空かない`);
        return false;
    }
    return true;
};

function reservationTrackAt(train, stIdx) {
    const r = train && train.trackChangeReservation;
    if (!r || (r.status !== "pending" && r.status !== "done")) return null;
    const tgt = STATION_MAP[r.stationName];
    if (tgt === undefined) return null;
    if (r.status === "done") {
        /* 予約の駅で運転を終える列車 (甲子園口の2番で折り返す列車など) だけ。通り抜ける列車は、ふだんの規則で発車の線路を決める
           (ここで線路を固定すると、京都の7番から上り内のように出られない線路へ発車しようとした) */
        return (r.arriveTrack && stIdx === tgt && trackDirOf(r.targetTrackId) === train.dir && train.trackId === r.targetTrackId &&
                trainEndsAt(train, r.stationName)) ? r.targetTrackId : null;
    }
    if (!r.arriveTrack || !r.viaStation || trackDirOf(r.arriveTrack) !== train.dir) return null;
    const via = STATION_MAP[r.viaStation];
    if (via === undefined) return null;
    if ((stIdx - via) * train.dir >= 0 && (tgt - stIdx) * train.dir >= 0) return r.arriveTrack;
    return null;
}

Train.prototype.reservedEntry = function (nextIdx) {
    const r = this.trackChangeReservation;
    if (!r || r.status !== "pending") return null;
    if (this.reservationStale(r)) return null;
    const own = this.game.trackMgr.blocks[this.turnbackTrack || this.trackId] ||
                this.game.trackMgr.blocks[this.trackId];
    const nb = own ? own[nextIdx] : null;
    if (!nb || nb.x === -1000 || !isRealStationBlock(nb) || blockStationName(nb) !== r.stationName) return null;
    if (r.arriveTrack && r.viaStation && this.trackId !== r.arriveTrack) {
        this.failReservation(`${r.viaStation}で${trackLabelOf(r.arriveTrack)}へ移れなかった`);
        return null;
    }
    if (trackDirOf(r.targetTrackId) && trackDirOf(r.targetTrackId) !== this.dir &&
        !crossArrivalAllowed(this, r.stationName, r.targetTrackId)) {
        this.failReservation("列車の向きが変わった");
        return null;
    }
    const rb = this.game.trackMgr.blocks[r.targetTrackId];
    const blk = rb ? rb[nextIdx] : null;
    if (!blk || blk.x === -1000 || blockStationName(blk) !== r.stationName) {
        this.failReservation("指定の線路へ進路が構成できない");
        return null;
    }
    const free = blk.lanes[r.targetLane] === null;
    if (!free) {
        if (r.waitSince === undefined || r.waitSince === null) r.waitSince = this.game.currentTime;
        if (this.game.currentTime - r.waitSince >= TRACK_RES_WAIT) {
            const occ = blk.lanes[r.targetLane];
            this.failReservation(`指定の番線が${occ && occ.trainNo ? " " + occ.trainNo + " の在線で" : ""}5分以上空かない`);
            return null;
        }
    } else {
        r.waitSince = null;
    }
    return { trackId: r.targetTrackId, block: blk, lane: r.targetLane, free: free };
};

/**
 * すでに予約の駅に居る列車は、その場で構内の転線をする。
 * 毎Tick呼ぶ (js/11-train-core.js の update)。
 * 通過済み・向きが変わったなどで当てはまらなくなった予約はここで片付ける。
 */
Train.prototype.applyTrackReservation = function () {
    const r = this.trackChangeReservation;
    if (!r || r.status !== "pending") return;
    if (this.reservationStale(r)) return;
    const blks = this.game.trackMgr.blocks[this.trackId];
    const cb = blks ? blks[this.currBlockIndex] : null;
    if (!cb) return;
    const rb = this.game.trackMgr.blocks[r.targetTrackId];
    const target = rb ? rb[this.currBlockIndex] : null;
    const hereName = isRealStationBlock(cb) ? blockStationName(cb) : "";

    // 予約の駅を通り過ぎた
    const sb = stationBlockOn(this.game, r.targetTrackId, r.stationName);
    if (sb && (sb.index - this.currBlockIndex) * this.dir < 0 && hereName !== r.stationName) {
        this.failReservation(`${r.stationName}駅を通過した`);
        return;
    }
    if (hereName !== r.stationName) return;

    // いまの位置がすでに指定の番線
    if (this.trackId === r.targetTrackId && this.lane === r.targetLane) {
        this.completeReservation("入っています");
        return;
    }
    if (trackDirOf(r.targetTrackId) && trackDirOf(r.targetTrackId) !== this.dir &&
        !crossArrivalAllowed(this, r.stationName, r.targetTrackId)) {
        this.failReservation("列車の向きが変わった");
        return;
    }
    if (!target || target.x === -1000 || blockStationName(target) !== r.stationName) {
        this.failReservation("指定の線路へ進路が構成できない");
        return;
    }
    if (target.lanes[r.targetLane] !== null) {
        if (r.waitSince === undefined || r.waitSince === null) r.waitSince = this.game.currentTime;
        if (this.game.currentTime - r.waitSince >= TRACK_RES_WAIT) {
            this.failReservation("指定の番線が5分以上空かない");
        }
        return;
    }
    // 構内の転線 (入換)。自分が入っている枠だけを空ける
    const at = cb.lanes.indexOf(this);
    if (at >= 0) cb.lanes[at] = null;
    this.trackId = r.targetTrackId;
    this.lane = r.targetLane;
    target.lanes[r.targetLane] = this;
    // 折り返しで「発車のときに入る線路」を覚えていた場合、同じ線路に移ったら消す
    if (this.turnbackTrack === this.trackId) this.turnbackTrack = null;
    this.completeReservation("転線しました");
};

/* ================================================================== ホームの無い線に旅客列車を停めない

   ■ 何が起きていたか
     芦屋の「下通」のような、ホームの無い通過線・待避線 (STATION_PLATFORM_RULES の lanes が false)
     に、新快速などの旅客列車が入ってそのまま客扱いの停車をしていた。
     着発線の選び方 (findFreeLane) が「空いているレーン」を探すだけで、
     ホームがあるかを見ていなかったため。

   ■ 決まり (全駅に同じく当てる)
     ・旅客列車 (普通・快速・新快速・特急) がその駅に停まる (客扱いをする) ときは、
       少なくとも片側にホームのある線にしか入れない。
     ・ホームのある線が空いていなければ、手前で待つ (ホームの無い線で客扱いをしない)。
     ・通過する列車・回送・貨物は、これまでどおりホームの無い線も通れる。
     ・ホームの無い線は、番線の定義のまま「ホームの無い線」として残す。
     ・指令の着発番線変更でも、停まる駅でホームの無い線は選べない。 */

const PASSENGER_TYPES = ["普通", "快速", "新快速", "特急"];

/** その列車がその駅で客扱いの停車をするか */
Train.prototype.passengerStopsAt = function (stName) {
    if (PASSENGER_TYPES.indexOf(this.type) < 0 || !stName) return false;
    if (this.serviceChange && this.serviceChange.at === stName) return true;
    if (this.dest === stName) return true;
    if (lineEndForBeyond(this.dest, this.trackId) === stName) return true;
    const st = (STATION_MAP[stName] !== undefined && STATIONS[STATION_MAP[stName]] &&
                STATIONS[STATION_MAP[stName]].name === stName) ? STATIONS[STATION_MAP[stName]] : { name: stName, stopTime: 60 };
    try { return !!this.shouldStop(st); } catch (e) { return false; }
};

/** その駅のそのレーンにホームがあるか (番線の定義の無い駅は、あるものとして扱う) */
function laneHasPlatform(stName, trackId, lane) {
    if (!STATION_PLATFORM_RULES[stName]) return true;
    if ((PLATFORM_OUTSIDE_LANE_DATA[stName] || []).indexOf(trackId) >= 0) return true;
    const e = stationLaneEntry(stName, trackId, lane);
    return e ? !!e.platform : true;
}

/* 番線の定義 (レーン) には入っていないが、実物ではホームのある線。
   山科 … 外側線 (列車線) と湖西線の列車は 1番・4番のりば (湖西線側のホーム) に停まる。
          番線の定義では外側線のレーンを「上通」「下通」として持っているだけなので、ここで補う。 */
const PLATFORM_OUTSIDE_LANE_DATA = { "山科": ["Up_Out", "Down_Out", "Kosei_Up", "Kosei_Down"] };

(function () {
    const base = Train.prototype.findFreeLane;
    Train.prototype.findFreeLane = function (block, toTrack) {
        const lane = base.call(this, block, toTrack);
        if (!block || block.freightTerminal || !(block.isStation || block.hoppoStationName)) return lane;
        const stName = block.hoppoStationName || (STATIONS[block.stationIdx] ? STATIONS[block.stationIdx].name : "");
        const tid = block.trackId || this.trackId;
        if (this.skipStopAt && this.skipStopAt !== stName) this.skipStopAt = null;
        if (this.crossingOutAt && this.crossingOutAt !== stName) this.crossingOutAt = null;
        /* 行き止まりの折返線 (甲子園口の2番) は、その駅で折り返す列車だけが入る。
           折り返す列車は空いていれば折返線を使い、通る列車は折返線以外の線へ。 */
        if (STATION_STUB_LANES[stName]) {
            const ends = this.dest === stName || (this.serviceChange && this.serviceChange.at === stName);
            const stubFree = [];
            for (let l = 0; l < block.lanes.length; l++) if (block.lanes[l] === null && isStubLane(stName, tid, l)) stubFree.push(l);
            if (ends && stubFree.length && (lane < 0 || !isStubLane(stName, tid, lane))) return stubFree[0];
            if (!ends && lane >= 0 && isStubLane(stName, tid, lane)) {
                for (let l = 0; l < block.lanes.length; l++) {
                    if (block.lanes[l] === null && !isStubLane(stName, tid, l) && laneHasPlatform(stName, tid, l)) return l;
                }
                return -1;
            }
        }
        /* 停まらない列車は、空いていれば通過線 (番線名が「上通」「下通」の線) を通る。
           芦屋の特急・貨物が 1番のりば (ホームの線) を通り抜け、新快速の着く線をふさいでいた。 */
        if (lane >= 0 && laneHasPlatform(stName, tid, lane) && !this.passengerStopsAt(stName) && this.dest !== stName) {
            for (let l = 0; l < block.lanes.length; l++) {
                if (block.lanes[l] !== null || laneHasPlatform(stName, tid, l)) continue;
                if (/通$/.test(platformLabelOf(stName, tid, l) || "")) return l;
            }
        }
        if (lane < 0 || laneHasPlatform(stName, tid, lane)) return lane;
        if (!this.passengerStopsAt(stName)) return lane;              // 通過なら通過線でよい
        /* その駅での客扱いを済ませて、同じ駅の中で隣の線路へ移って発車するとき
           (西明石で下り内側線から下り外側線へ出る など) は、もう停車ではないので
           ホームの無い線でよい。ここで止めると、この列車を待って譲った列車と
           互いに待ち合って動けなくなる。 */
        {
            const cur = (this.game.trackMgr.blocks[this.trackId] || [])[this.currBlockIndex];
            if (cur && cur !== block && isRealStationBlock(cur) && blockStationName(cur) === stName && this.hasStoppedAtCurrent) {
                this.crossingOutAt = stName;                           // 客扱いを済ませて渡り線を通って出ていく途中
                return lane;
            }
        }
        /* 停まる列車がホームの無い線を選ばれた → 進路のつながっている、ホームのある線を探す */
        const hour = (this.game.currentTime / 3600) % 24;
        // 進路は入る線路 (tid) で見る。複々線の端で外側線から内側線へ移るときは this.trackId と違う
        const pref = stationPreferredLanes(stName, tid, this.type, hour, "arrive");
        const out = (toTrack && toTrack !== tid) ? stationRouteLanes(stName, toTrack, "depart") : null;
        let reachable = 0;
        for (let l = 0; l < block.lanes.length; l++) {
            if (!laneHasPlatform(stName, tid, l)) continue;
            if (pref && pref.indexOf(l) < 0) continue;
            if (out && out.indexOf(l) < 0) continue;
            reachable++;
            if (block.lanes[l] === null) return l;
        }
        if (reachable > 0) return -1;                                  // ホームのある線が空くまで手前で待つ
        /* 指令の着発番線変更で、手前の駅で別の線路へ移ってから入る予定 (r.arriveTrack) なら、
           この線路で入れないことを理由に行先を延ばしたり通過にしたりしない (先読みで呼ばれることがある) */
        {
            const rv = this.trackChangeReservation;
            if (rv && rv.status === "pending" && rv.stationName === stName && rv.arriveTrack && rv.arriveTrack !== tid) return lane;
        }
        /* この線路からはホームのある線へ入れない (例: 電車線にしかホームの無い駅で、
           列車線に回った普通)。ホームの無い線で客扱いはしないので、この駅は停まらずに通る。
           終着駅だけは例外 (そこで運転を終える)。 */
        if (this.dest === stName) {
            /* 終着駅なのに、この線路ではホームに入れない (運転整理で短縮された列車など)。
               ホームの無い線で運転を終えることはできないので、この線路にホームがあって
               折り返せる、前方の駅まで行先を延ばす。 */
            let nx = stName;
            for (let k = 0; k < 10; k++) {
                nx = nextReversibleAhead(nx, this.dir);
                if (!nx) break;
                const nb = (this.game.trackMgr.blocks[tid] || []).find(b => b.x !== -1000 && isRealStationBlock(b) && blockStationName(b) === nx);
                /* 延長する区間に、いまの編成で入れることも条件 (明石の 207系・321系は西明石より西へ行かない) */
                if (nb && nb.lanes.some((_, l) => laneHasPlatform(nx, tid, l)) &&
                    this.game.fleet.canServe(this.vehicles, stName, this.type, tid, nx, null)) {
                    this.game.ui.updateBanner(`【運転整理】${this.trainNo} は${stName}駅の${trackLabelOf(tid)}にホームが無いため、行先を ${nx} に延長します。`, "banner-orange");
                    this.dest = nx;
                    break;
                }
            }
            if (this.dest === stName) return lane;                    // 延ばせる駅が無い (念のため)
        }
        this.skipStopAt = stName;
        return lane;
    };
    // ホームへ入れない駅は通過する (上の skipStopAt)
    const baseStop = Train.prototype.shouldStop;
    Train.prototype.shouldStop = function (st) {
        if (st && this.skipStopAt && st.name === this.skipStopAt && this.dest !== st.name) return false;
        return baseStop.call(this, st);
    };
})();

/* ================================================================== 放出・徳庵の番線 (利用者の指摘)

   ■ 決まり
     ・学研都市線の快速は、徳庵・放出では普通を追い抜かない (待避の判定は PASSING_STATIONS)。
     ・放出の 2番・3番 に入れるのは、放出で始発・終着・折り返しをする列車
       (放出の電留線に出入りする列車を含む) だけ。通る列車は 1番 (四条畷方面)・4番 (京橋方面) に入る。
       ★2026-12 に放出をおおさか東線と1つの駅にしたとき、番線を実物どおりに直した (以前は 1番と4番・2番と3番が逆。
         WP放出駅: 1 学研 四条畷方面 / 2 おおさか東線 久宝寺方面 / 3 おおさか東線 新大阪方面 / 4 学研 京橋方面。
         js/03-stations.js の MERGED_STATIONS)
     ・徳庵の 3番 (下りの待避線) も、徳庵で運転を終える・折り返す列車だけが使う。
       通る列車は 2番に入る (ここで普通が待避線に入ると、快速が追い抜けてしまう)。
   ■ 詰まらないように
     通る列車は 1番・4番 (徳庵は 2番) が空くまで手前で待つだけなので、
     互いに待ち合う形にはならない (2番・3番 を使う列車は通る列車を待たずに出入りできる)。
     徳庵だけは、輸送障害などで10分以上動けないときに限り 3番 を使ってよい。 */
const LOCAL_USE_LANES = {
    "放出": { Tozai_Up: ["1"], Tozai_Down: ["3"] },   // 学研都市線の普通が待避で使うおおさか東線のホーム (1・3番。2026-12 番号を実物どおりに)
    "徳庵": { Tozai_Down: ["3"], relaxStuck: 600 }
};

/** その列車がその駅で始発・終着・折り返し (種別・行先の変更) をするか */
Train.prototype.usesStationLocally = function (stName) {
    if (this.dest === stName || this.startName === stName) return true;
    if (this.serviceChange && this.serviceChange.at === stName) return true;
    if (typeof lineEndForBeyond === "function" && lineEndForBeyond(this.dest, this.trackId) === stName) return true;
    return false;
};

/** その番線が「その駅で始発・終着・折り返しをする列車だけ」の番線か */
function localUseLane(stName, trackId, lane) {
    const def = LOCAL_USE_LANES[stName];
    const labels = def && def[trackId];
    if (!labels) return false;
    return labels.indexOf(String(displayPlatformLabel(stName, trackId, lane))) >= 0;
}

(function () {
    const base = Train.prototype.findFreeLane;
    Train.prototype.findFreeLane = function (block, toTrack) {
        const lane = base.call(this, block, toTrack);
        if (!block || block.freightTerminal || !(block.isStation || block.hoppoStationName)) return lane;
        const stName = blockStationName(block);
        const def = LOCAL_USE_LANES[stName];
        if (!def) return lane;
        const tid = block.trackId || this.trackId;
        if (!def[tid]) return lane;
        if (this.usesStationLocally(stName)) {
            // 始発・終着・折り返しの列車は、空いていれば 2番・3番 を使う (通る列車の番線を空けておく)
            if (lane >= 0 && localUseLane(stName, tid, lane)) return lane;
            for (let l = 0; l < block.lanes.length; l++) {
                if (block.lanes[l] === null && localUseLane(stName, tid, l) && canArriveAt(stName, tid, l)) return l;
            }
            return lane;
        }
        if (lane < 0 || !localUseLane(stName, tid, lane)) return lane;
        for (let l = 0; l < block.lanes.length; l++) {
            if (block.lanes[l] === null && !localUseLane(stName, tid, l) && canArriveAt(stName, tid, l)) return l;
        }
        if (def.relaxStuck && this.stuckTime > def.relaxStuck) return lane;
        return -1;                            // 通る列車は 1番・4番 (徳庵は 2番) が空くまで待つ
    };

    /* 始発・折り返し・留置線からの発車 (pickRouteLane の "depart") は、その駅を使う列車なので、
       空いていれば 2番・3番 から出す (通る列車の 1番・4番 をふさがない)。 */
    const basePick = pickRouteLane;
    pickRouteLane = function (block, stName, trackId, mode, type, hour, outer) {
        const lane = basePick(block, stName, trackId, mode, type, hour, outer);
        if (mode !== "depart" || !block || !LOCAL_USE_LANES[stName] || !LOCAL_USE_LANES[stName][trackId]) return lane;
        if (lane >= 0 && localUseLane(stName, trackId, lane)) return lane;
        for (let l = 0; l < block.lanes.length; l++) {
            if (block.lanes[l] === null && localUseLane(stName, trackId, l)) return l;
        }
        return lane;
    };
})();

/**
 * ★列車の行く先を、線区・線路の境目を越えてたどる (編成検索の到着・発車の見込み。利用者の指摘 2026-10)。
 * trainStationsAhead はいまの線路だけを見るので、宝塚線から東西線へ入る木津行きは尼崎まで、
 * 外側線を走る列車は外側線の駅までしか出なかった。ここでは列車の動き (move / checkLogicUpdates) と同じ決まりで
 *   尼崎 … amaOutTrack (宝塚線・東西線・本線の振り分け) / 山科・近江塩津 … 湖西線の分岐・合流 /
 *   線路の端 (複々線の端・分岐線の端) … 同じ向きの続いている線路 (内側線⇔外側線・本線)
 * へ乗り移りながら進む。戻り値 [{ name, blocks, trackId, idx }] (blocks はいまの位置からの閉塞の数、idx はその駅のブロック番号)。
 */
function trainRouteAhead(game, t, maxN) {
    const out = [];
    if (!t || !t.dir) return out;
    const B = game.trackMgr.blocks;
    let tid = t.turnbackTrack || t.trackId, i = t.currBlockIndex, steps = 0;
    const dir = t.dir;
    const ok = (id, k) => { const b = B[id] && B[id][k]; return !!(b && b.x !== -1000); };
    for (let guard = 0; guard < 2000 && out.length < (maxN || 30); guard++) {
        const b = B[tid] && B[tid][i];
        if (!b || b.x === -1000) break;
        if (isRealStationBlock(b)) {
            const n = blockStationName(b);
            if (n && (!out.length || out[out.length - 1].name !== n)) out.push({ name: n, blocks: steps, trackId: tid, idx: i });
            if (n === t.dest) break;
            // 線路図の外が行先 (奈良・加茂 など) の列車は、線区の端の打ち切りの駅 (木津 など) まで
            if (n && typeof lineEndForBeyond === "function" && lineEndForBeyond(t.dest, t.trackId) === n) break;
            // 分岐・合流
            if (n === "尼崎" && typeof amaOutTrack === "function") {
                const o = amaOutTrack({ dir: dir, trackId: tid, dest: t.dest, type: t.type });
                if (o && o !== tid && ok(o, i)) tid = o;
            }
            if (n === "山科") {
                if (dir === -1 && tid === "Kosei_Down") tid = (t.type === "新快速" || t.type === "特急") ? "Down_Out" : "Down_In";
                else if (dir === 1 && t.isKoseiRoute && tid.indexOf("Kosei") < 0 && ok("Kosei_Up", i)) tid = "Kosei_Up";
            }
            if (n === "近江塩津") {
                if (dir === 1 && tid === "Kosei_Up") tid = "Up_Out";
                else if (dir === -1 && t.isKoseiRoute && tid.indexOf("Kosei") < 0 && ok("Kosei_Down", i)) tid = "Kosei_Down";
            }
        }
        let nx = i + dir;
        if (!ok(tid, nx)) {
            // 線路の端: 同じ向きの続いている線路へ
            const cands = [];
            if (/_In$/.test(tid)) cands.push(tid.replace("_In", "_Out"));
            if (/_Out$/.test(tid)) cands.push(tid.replace("_Out", "_In"));
            if (/Hoppo/.test(tid)) cands.push(dir === 1 ? "Up_Out" : "Down_Out");
            /* ★分岐線から本線へ移れるのは、本線とつながる駅 (尼崎・山科・近江塩津) の先だけ。
                 分岐線の駅の番号は本線と同じ目盛りなので、木津・新三田・永原 の先で本線へ移ると、
                 同じ番号の本線の駅 (米原のあたり・宝塚線なら西宮のあたり) を走ることになり、
                 学研都市線の列車が米原の発車標に出ていた (利用者の指摘 2026-12) */
            const last = out.length ? out[out.length - 1].name : "";
            if (/^(Kosei|Fukuchi|Tozai)_/.test(tid) && ["尼崎", "山科", "近江塩津"].indexOf(last) >= 0) {
                cands.push(dir === 1 ? "Up_In" : "Down_In", dir === 1 ? "Up_Out" : "Down_Out");
            }
            const c = cands.find(id => ok(id, nx));
            if (!c) break;
            tid = c;
        }
        i = nx; steps++;
    }
    return out;
}

/* ================================================================== 山崎の下り待避線 (下待) (利用者の指摘 2026-12)

   ■ 配線
     山崎の下り外側線は 1番 (ホームのある線) の外側に、ホームの無い待避線「下待」を持つ
     (js/03-stations.js の STATION_PLATFORM_RULES・stationLaneBaseYs、js/40-tid-theme.js の ★山崎)。
     以前は 回送・貨物 も 1番 を選び (findFreeLane の「0番レーンから」)、下待は一日じゅう使われていなかった。
   ■ 決まり
     ・下り外側線を走る足の遅い列車 (回送 ― はまかぜ・こうのとり の送り込み回送を含む ―・貨物・臨時・工臨 など
       お客様の乗る優等列車でないもの) は、後ろから速い列車 (快速・新快速・特急) が迫っていて、
       次の待避できる駅に入る前に追いつかれる見込みなら、下待に入って先に通す。
     ・下待に入った列車は、その速い列車が山崎を過ぎるまで待ってから出る (待ちの上限 YMZ_REFUGE.maxWait)。
     ・山崎に停まる旅客列車は下待に入らない (ホームが無い。上の「ホームのある線」の決まりのとおり)。
   ■ 詰まらないように
     速い列車の入る線 (下待以外の線) が空いていないときは待たない (互いに待ち合う形にしない)。
     止まっている速い列車 (60秒以上動けていない) は待たない。
   ★山崎は OVERTAKE_STATIONS / PASSING_STATIONS には入れない。それらは内側線・上りの待避や
     折り返し・転線の判定にも使うので、下り外側線の下待だけをここで扱う。 */
const YMZ_REFUGE = { st: "山崎", track: "Down_Out", label: "下待", lookBlocks: UNITS_PER_STATION * 4, maxEta: 360, maxWait: 360 };
const YMZ_FAST_TYPES = ["快速", "新快速", "特急"];

/** 山崎の下待を使ってよい (足の遅い) 列車か */
function ymzSlowTrain(t) {
    if (!t || t.overnightStable || t.type === "留置") return false;
    return PASSENGER_TYPES.indexOf(t.type) < 0;
}

/** その駅のブロックの下待のレーン番号 (無ければ -1) */
function ymzRefugeLane(block) {
    if (!block || block.trackId !== YMZ_REFUGE.track || !isRealStationBlock(block) ||
        blockStationName(block) !== YMZ_REFUGE.st) return -1;
    for (let l = 0; l < block.lanes.length; l++) {
        if (platformLabelOf(YMZ_REFUGE.st, YMZ_REFUGE.track, l) === YMZ_REFUGE.label) return l;
    }
    return -1;
}

/**
 * 山崎 (block) で t を追い抜かせるべき、後ろの速い列車を返す (無ければ null)。
 * overtakeWorthWaiting と同じ考え方で、t が次の待避できる駅 (または行先) に入る前に
 * 速い列車が2閉塞の内まで迫る見込みなら待つ。
 */
function ymzOvertaker(t, block) {
    const blks = t.game.trackMgr.blocks[YMZ_REFUGE.track];
    if (!blks || t.dir !== -1) return null;
    const here = block.index;
    const runMe = BLOCK_RUN_SEC[t.type] || BLOCK_RUN_SEC["普通"];
    // t が山崎から次の待避できる駅 (または行先) に入るまで
    let tMe = 0;
    const ahead = [];
    for (let j = 1; j <= UNITS_PER_STATION * 10; j++) {
        const c = blks[here + t.dir * j];
        if (!c || c.x === -1000) break;
        tMe += runMe;
        ahead.push(c);
        if (isRealStationBlock(c)) {
            const n = blockStationName(c);
            if (n === t.dest || (c.lanes.length >= 2 && (PASSING_STATIONS.indexOf(n) >= 0 || !!FREIGHT_TERMINALS[n]))) break;
        }
    }
    const dwellOf = (f, c) => (isRealStationBlock(c) && f.passengerStopsAt(blockStationName(c)))
        ? ((STATIONS[c.stationIdx] && STATIONS[c.stationIdx].stopTime) || 60) : 0;
    for (let k = 0; k <= YMZ_REFUGE.lookBlocks; k++) {
        const b = blks[here - t.dir * k];
        if (!b || b.x === -1000) break;
        for (const f of b.lanes) {
            if (!f || f === t || f.dir !== t.dir || YMZ_FAST_TYPES.indexOf(f.type) < 0) continue;
            if (f.state === "finished" || f.state === "in_depot" || f.stuckTime > 60) continue;
            if (k === 0) return f;                                  // もう山崎に居る (まもなく追い抜く)
            const runF = BLOCK_RUN_SEC[f.type] || BLOCK_RUN_SEC["普通"];
            // 速い列車が山崎に着くまで
            let tF = (["stopped", "holding", "waiting_start"].indexOf(f.state) >= 0) ? Math.max(0, f.timer || 0) : 0;
            for (let m = k - 1; m >= 0; m--) {
                tF += runF;
                if (m > 0) tF += dwellOf(f, blks[here - t.dir * m]);
            }
            if (tF > YMZ_REFUGE.maxEta || f.dest === YMZ_REFUGE.st) continue;
            // そこから t の次の待避駅の手前まで
            tF += dwellOf(f, block);
            ahead.forEach((c, i) => { tF += runF; if (i < ahead.length - 1) tF += dwellOf(f, c); });
            if (tF < tMe + 2 * runF) return f;
        }
    }
    return null;
}

(function () {
    /* 着発番線: 速い列車に追いつかれる足の遅い列車は下待へ */
    const base = Train.prototype.findFreeLane;
    Train.prototype.findFreeLane = function (block, toTrack) {
        const lane = base.call(this, block, toTrack);
        const rl = ymzRefugeLane(block);
        if (rl < 0 || lane === rl || block.lanes[rl] !== null) return lane;
        if (!ymzSlowTrain(this) || this.dest === YMZ_REFUGE.st || this.passengerStopsAt(YMZ_REFUGE.st)) return lane;
        if (toTrack && toTrack !== YMZ_REFUGE.track) return lane;
        return ymzOvertaker(this, block) ? rl : lane;
    };

    /* 下待に居るあいだは、速い列車が山崎を過ぎるまで待つ */
    const baseHold = Train.prototype.checkHold;
    Train.prototype.checkHold = function (isStarting) {
        if (baseHold.call(this, isStarting)) return true;
        if (this.trackId !== YMZ_REFUGE.track || this.forceStart || !ymzSlowTrain(this)) return false;
        const b = (this.game.trackMgr.blocks[this.trackId] || [])[this.currBlockIndex];
        const rl = ymzRefugeLane(b);
        if (rl < 0 || this.lane !== rl || (this.stuckTime || 0) >= YMZ_REFUGE.maxWait) return false;
        const f = ymzOvertaker(this, b);
        if (!f) return false;
        // 速い列車の入る線が空いていなければ待たない (互いに待ち合わない)
        if (f.currBlockIndex !== b.index && !b.lanes.some((x, l) => l !== rl && x === null)) return false;
        this._routineHold = true;
        this.ymzRefugeBy = f.trainNo;                                  // 検証用 (tools/check_yamazaki.js)
        return true;
    };
})();
