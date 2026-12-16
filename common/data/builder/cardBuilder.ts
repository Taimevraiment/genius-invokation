import { Card, Trigger, VersionWrapper } from "../../../typing";
import {
    CARD_SUBTYPE, CARD_TAG, CARD_TYPE, CardSubtype, CardTag, CardType,
    DICE_COST_TYPE, DICE_TYPE,
    DICE_TYPE_CODE,
    DiceCostType,
    DiceType, ELEMENT_CODE, ELEMENT_TYPE, ElementType, HERO_LOCAL_CODE_KEY,
    OfflineVersion,
    OnlineVersion, PURE_ELEMENT_CODE_KEY, PureElementCode, STATUS_TYPE, VERSION, Version, WEAPON_TYPE_CODE_KEY,
    WeaponType, WeaponTypeCode
} from "../../constant/enum.js";
import { ELEMENT_NAME, GUYU_PREIFIX, HERO_LOCAL_NAME, WEAPON_TYPE_NAME } from "../../constant/UIconst.js";
import CmdsGenerator from "../../utils/cmdsGenerator.js";
import { getElByHid, getEntityHandleEvent, getHidById, getVehicleIdByCid, versionWrap } from "../../utils/gameUtil.js";
import { convertToArray, deleteUndefinedProperties, isCdt } from "../../utils/utils.js";
import { ArrayStatus, BaseCostBuilder, Entity, EntityBuilderHandleEvent, EntityHandleEvent, EntityHandleRes, InputHandle, VersionMap } from "./baseBuilder.js";

export interface CardHandleEvent extends EntityHandleEvent {
    slotUse: boolean,
    autoUse: boolean,
}

export interface CardHandleRes extends EntityHandleRes {
    canSelectHero?: boolean[],
    isDestroy?: boolean,
    exec?: () => boolean,
}

export interface CardBuilderHandleEvent extends CardHandleEvent, EntityBuilderHandleEvent {
    execmds: CmdsGenerator,
}

export interface CardBuilderHandleRes extends Omit<CardHandleRes, 'triggers' | 'element' | 'hidxs' | 'exec'> {
    triggers?: Trigger | Trigger[],
    element?: DiceCostType,
    hidxs?: number | number[],
    exec?: () => any,
}

export class GICard extends Entity {
    shareId: number; // 分享码id
    sinceVersion: OnlineVersion; // 加入的版本
    offlineVersion: OfflineVersion | null; // 线下版本
    cost: number; // 费用
    costChanges: number[] = [0, 0, 0]; // 费用变化 [主, 无色(用于天赋的无色骰), 附着状态使费用变化]
    costType: DiceType; // 费用类型
    type: CardType; // 牌类型
    subType: CardSubtype[]; // 副类型
    tag: CardTag[]; // 特殊作用标签
    userType: number | WeaponType; // 使用人类型匹配：0全匹配 匹配武器Hero.weaponType 匹配天赋/特技Hero.id
    energy: number; // 需要的充能
    anydice: number; // 除了元素骰以外需要的任意骰
    attachments: ArrayStatus = new ArrayStatus(); // 附着效果状态
    handle: (card: Card, event: InputHandle<CardHandleEvent>) => CardHandleRes; // 卡牌发动的效果函数
    reset: (card: Card) => void; // 重置每回合次数
    canSelectHero: number; // 能选择角色的数量 若为负数则为选择对方角色
    canSelectSummon: -1 | 0 | 1; // 能选择的召唤物 -1不能选择 0能选择敌方 1能选择我方
    canSelectSupport: -1 | 0 | 1; // 能选择的支援 -1不能选择 0能选择敌方 1能选择我方
    cidx: number = -1; // 在手牌中的序号
    UI: {
        src: string, // 图片url
        description: string, // 卡牌描述
        cnt: number, // 卡牌数量，默认为2
        descriptions: string[], // 处理后的技能描述
        explains: string[], // 要解释的文本
        curVersion: Version, // 当前版本
        versionChanges: Version[], // 版本变更
        class?: string, // 动画的class
    };
    constructor(
        id: number, shareId: number, name: string, version: OnlineVersion, curVersion: Version, description: string, src: string,
        cost: number, costType: DiceType, type: CardType, subType?: CardSubtype | CardSubtype[],
        userType: number | WeaponType = 0, offlineVersion: OfflineVersion | null = null,
        handle?: (card: Card, event: CardBuilderHandleEvent, version: VersionWrapper) => CardBuilderHandleRes | undefined | void,
        options: {
            tag?: CardTag[], uct?: number, pct?: number, expl?: string[], energy?: number, anydice?: number, cnt?: number,
            canSelectSummon?: 0 | 1 | -1, canSelectSupport?: 0 | 1 | -1, canSelectHero?: number, isUseNightSoul?: boolean,
            isResetUct?: boolean, isResetPct?: boolean, ver?: Version, readySkillStatus?: number,
            vars?: Record<string, number>, versionChanges?: Version[],
        } = {}
    ) {
        const { tag = [], uct = -1, pct = 0, expl = [], energy = 0, anydice = 0, canSelectSummon = -1, cnt = 2, canSelectHero = 0,
            isResetPct = true, isResetUct = false, canSelectSupport = -1, ver = VERSION[0], isUseNightSoul,
            readySkillStatus = 0, vars, versionChanges = [] } = options;
        super(id, name, { uct, pct, vars });
        this.shareId = shareId;
        this.sinceVersion = version;
        this.offlineVersion = offlineVersion;
        subType ??= [];
        subType = convertToArray(subType);
        const hid = getHidById(id);
        description = description
            .replace(/(?<=〖)ski,(\d)(?=〗)/g, `ski${hid},$1`)
            .replace(/(?<=【)ski,(\d)(?=】)/g, `ski${hid},$1`)
            .replace(/\[useCnt\]/g, `【[可用次数]：${uct}】`);
        this.UI = {
            description,
            src,
            cnt,
            descriptions: [],
            curVersion,
            versionChanges,
            explains: [
                ...(description.match(/(?<=〖)[^〖〗]+\d(?=〗)/g) ?? []),
                ...(description.match(/(?<=【)[^【】]+\d(?=】)/g) ?? []),
                ...expl,
            ],
        }
        if (tag.includes(CARD_TAG.LocalResonance)) this.UI.description += `；（牌组包含至少2个「${HERO_LOCAL_NAME[tag[1] as keyof typeof HERO_LOCAL_NAME]}」角色，才能加入牌组）`;
        else if (subType.includes(CARD_SUBTYPE.Weapon)) this.UI.description += `；（「${WEAPON_TYPE_NAME[userType as WeaponType]}」【角色】才能装备。角色最多装备1件「武器」）`;
        else if (subType.includes(CARD_SUBTYPE.Relic)) this.UI.description += `；（角色最多装备1件「圣遗物」）`;
        else if (subType.includes(CARD_SUBTYPE.Vehicle)) {
            const vehicle = `rsk${getVehicleIdByCid(id)}`;
            const vehicleDesc = ` [特技]：【${vehicle}】；${uct > 0 ? `【[可用次数]：${uct}】；` : ''}`;
            if (this.UI.description.includes('{vehicle}')) {
                this.UI.description = this.UI.description.replace('{vehicle}', vehicleDesc);
            } else {
                this.UI.description += (this.UI.description != '' ? '；' : '') + vehicleDesc;
            }
            this.UI.description += `；（角色最多装备1个「特技」）`;
            this.UI.explains.push(vehicle);
            const ohandle = handle;
            const destroyTriggers: Trigger[] = ['action-start', 'action-start-oppo'];
            if (isUseNightSoul) {
                handle = (card, event, ver) => {
                    const res = ohandle?.(card, event, ver);
                    const { hero, trigger, execmds, cmds } = event;
                    const nightSoul = hero.heroStatus.get(STATUS_TYPE.NightSoul);
                    if (!nightSoul) return res;
                    if (trigger == 'slot-destroy') {
                        if (!res?.triggers?.includes('slot-destroy')) {
                            cmds.clear();
                            execmds.clear();
                        }
                        return { triggers: 'slot-destroy', notLog: true, exec: () => nightSoul.dispose() }
                    }
                    if (destroyTriggers.includes(trigger) && nightSoul.useCnt == 0) {
                        if (!res?.triggers?.includes(trigger)) {
                            cmds.clear();
                            execmds.clear();
                        }
                        return { triggers: destroyTriggers, isDestroy: true, notLog: true }
                    }
                    execmds.consumeNightSoul(hero.hidx);
                    return res;
                }
            } else {
                handle = (card, event, ver) => {
                    const res = ohandle?.(card, event, ver) ?? {};
                    const { trigger, cmds, execmds, source } = event;
                    if (readySkillStatus > 0) {
                        if (card.useCnt == 0 && trigger == 'status-destroy' && source == readySkillStatus) {
                            cmds.clear();
                            execmds.clear();
                            return { triggers: trigger, isDestroy: true }
                        }
                    } else if (destroyTriggers.includes(trigger) && card.useCnt == 0) {
                        cmds.clear();
                        execmds.clear();
                        return { triggers: destroyTriggers, isDestroy: res.isDestroy ?? true }
                    }
                    if (trigger != 'vehicle' || res.triggers?.includes('vehicle')) return res;
                    if (!!res.triggers) {
                        cmds.clear();
                        execmds.clear();
                    }
                    return {
                        triggers: 'vehicle',
                        exec: () => {
                            card.minusUseCnt();
                            return isCdt(!res.triggers, () => res.exec?.());
                        },
                    }
                }
            }
        } else if (subType.includes(CARD_SUBTYPE.Food)) {
            if (tag.includes(CARD_TAG.Revive)) this.UI.description += `；（每回合中，最多通过「料理」复苏1个角色，并且每个角色最多食用1次「料理」）`;
            else this.UI.description += `；（每回合每个角色最多食用1次「料理」）`;
            const ohandle = handle;
            handle = (card, event, ver) => {
                const res = ohandle?.(card, event, ver) ?? {};
                const ressts = typeof res?.status == 'number' ? [res.status] : res?.status ?? [];
                const { heros, cmds, combatStatus } = event;
                return {
                    isValid: heros?.some(h => !h.heroStatus.has(303300)),
                    ...res,
                    status: [...ressts, 303300],
                    canSelectHero: res.canSelectHero != undefined ? res.canSelectHero :
                        cmds?.hasCmds('heal') && ver.lt('v6.1.0') ? heros?.map(h => h.isHurt) :
                            cmds.hasCmds('revive') ? heros?.map(h => h.hp <= 0 && !combatStatus.has(303307)) :
                                res.canSelectHero,
                    notPreview: true,
                }
            }
        } else if (subType.includes(CARD_SUBTYPE.Talent)) {
            const hro = `hro${hid}`;
            const ski = `ski${hid},${userType}`;
            if (subType.includes(CARD_SUBTYPE.Action)) {
                if (!this.UI.explains.includes(ski)) this.UI.explains.unshift(ski);
                const ohandle = handle;
                const skillId = userType == -2 || userType == -4 ? -1 : hid * 10 + (userType as number) + 1;
                const needFront = userType != -1 && userType != -4;
                handle = (card, event, ver) => {
                    const { slotUse, autoUse, cmds } = event;
                    const ohandleres = ohandle?.(card, event, ver);
                    if (slotUse && !cmds.isUseSkill && skillId != -1) {
                        cmds.useSkill({ skillId, autoUse });
                        const afterCmds = [...cmds.after.value];
                        cmds.group().addCmds(afterCmds);
                        return { triggers: 'skill', ...ohandleres }
                    }
                    return { ...ohandleres, isValid: (ohandleres?.isValid ?? true) && (!needFront || !!event.heros.get(hid)?.isFront) };
                }
            }
            if (userType == -3) {
                const ohandle = handle;
                handle = (card, event, ver) => {
                    const ohandleres = ohandle?.(card, event, ver);
                    return { ...ohandleres, isValid: (ohandleres?.isValid ?? true) && !!event.heros.get(hid)?.isFront };
                }
            }
            this.UI.description = this.UI.description
                .replace(/{action，([^\}]*)}/, `[战斗行动]：我方出战角色为【hro】时，装备此牌。；【hro】装备此牌后，立刻使用一次‹#f4dca2【ski】›，$1。`)
                .replace(/{action([^\}]*)}/, `[战斗行动]：我方出战角色为【hro】时，装备此牌。；【hro】装备此牌后，$1立刻使用一次‹#f4dca2【ski】›。`)
                .replace(/{quick([^\}]*)}/, '〔*[card][快速行动]：装备给我方的【hro】$1〕')
                .replace(/(?<=〖)ski(?=〗)/g, ski)
                .replace(/(?<=【)ski(?=】)/g, ski)
                + `；（牌组中包含【${hro}】，才能加入牌组）`;
            userType = hid;
        } else if (subType.includes(CARD_SUBTYPE.Legend)) {
            this.UI.description += `；（整局游戏只能打出一张「秘传」卡牌\\；这张牌一定在你的起始手牌中）`;
            this.UI.cnt = 1;
        } else if (subType.includes(CARD_SUBTYPE.ElementResonance)) {
            const elCode = Math.floor(id / 100) % 10 as PureElementCode;
            if (id == 331721) this.UI.description += `；（牌组包含至少2个「${HERO_LOCAL_NAME[HERO_LOCAL_CODE_KEY[7]]}」角色，才能加入牌组）`;
            else this.UI.description += `；（牌组中包含至少2个‹${elCode}${ELEMENT_NAME[PURE_ELEMENT_CODE_KEY[elCode]]}›角色，才能加入牌组）`;
        } else if (subType.includes(CARD_SUBTYPE.Adventure)) {
            this.UI.description += `；（「冒险地点」只能通过冒险生成，无法加入牌组）`;
        } else if (subType.includes(CARD_SUBTYPE.Blessing)) {
            this.UI.cnt = 1;
        }
        if (tag.includes(CARD_TAG.Barrier)) {
            const ohandle = handle;
            handle = (card, event, ver) => {
                const { restDmg = -1 } = event;
                const res = ohandle?.(card, event, ver) ?? {};
                if (restDmg == -1) return res;
                return { ...res, triggers: 'reduce-dmg' }
            }
        }
        this.UI.description = this.UI.description.replace(/(?<=〖)hro(?=〗)/g, `hro${hid}`).replace(/(?<=【)hro(?=】)/g, `hro${hid}`);
        this.cost = cost;
        this.costType = costType;
        this.type = type;
        this.subType = subType ?? [];
        this.tag = tag;
        this.userType = userType == -1 ? hid : userType;
        this.canSelectHero = canSelectHero;
        this.reset = card => {
            if (isResetPct) card.setPerCnt(pct);
            if (isResetUct) card.setUseCnt(uct);
        }
        if (this.UI.src.startsWith('#')) this.UI.src = `${GUYU_PREIFIX}${this.UI.src.slice(1) || id}`;
        this.handle = (card, event) => {
            const cmds = CmdsGenerator.ins;
            const execmds = CmdsGenerator.ins;
            const { players, pidx, ...oevent } = event;
            const pevent = getEntityHandleEvent(pidx, players, event, card);
            const cevent: CardBuilderHandleEvent = {
                slotUse: false,
                autoUse: false,
                ...pevent,
                ...deleteUndefinedProperties(oevent),
                cmds,
                execmds,
            };
            const builderRes = handle?.(card, cevent, versionWrap(ver)) ?? {};
            const { status, statusOppo, summon, summonOppo, support, supportOppo, hidxs, triggers, element } = builderRes;
            let { isValid = true } = builderRes;
            (cevent.trigger ? execmds : cmds).getStatus(status, { hidxs })
                .getStatus(statusOppo, { hidxs, isOppo: true })
                .getSummon(summon)
                .getSummon(summonOppo, { isOppo: true })
                .getSupport(support)
                .getSupport(supportOppo, { isOppo: true });
            if (cevent.trigger == 'reset') {
                this.reset(card);
                if (!builderRes.triggers?.includes('reset')) {
                    cmds.clear();
                    execmds.clear();
                }
                builderRes.notLog = true;
                builderRes.isAddTask = false;
            }
            card.attachments.forEach(atch => {
                const { cardDiceType } = atch.handle(atch, event);
                if (cardDiceType == undefined) return;
                card.variables.cardDiceType = DICE_TYPE_CODE[cardDiceType];
            });
            if (cmds.isUseSkill) {
                isValid &&= !cevent.heros.getFront().heroStatus.has(STATUS_TYPE.NonAction);
            }
            const res: CardHandleRes = {
                ...builderRes,
                cmds,
                execmds,
                isValid,
                triggers: isCdt(triggers, convertToArray(triggers) as Trigger[]),
                element: isCdt(element == DICE_COST_TYPE.Omni, ELEMENT_TYPE.Physical, element as ElementType),
                hidxs: isCdt(builderRes.hidxs != undefined, convertToArray(builderRes.hidxs) as number[]),
                exec: () => builderRes.exec?.() === true,
            }
            return res;
        }
        this.setUseCnt(uct);
        this.setPerCnt(pct);
        this.energy = energy;
        this.anydice = anydice;
        this.canSelectSummon = canSelectSummon;
        this.canSelectSupport = canSelectSupport;
    }
    get costChange(): number {
        return this.costChanges.reduce((a, b) => a + b);
    }
    get rawDiceCost(): number {
        return this.cost + this.anydice;
    }
    get currDiceCost(): number {
        return this.rawDiceCost - this.costChanges[2];
    }
    setCnt(cnt: number): Card {
        this.UI.cnt = cnt;
        return this;
    }
    hasSubtype(...subtypes: CardSubtype[]): boolean {
        return this.subType.some(v => subtypes.includes(v));
    }
    hasTag(...tags: CardTag[]): boolean {
        return this.tag.some(v => tags.includes(v));
    }
    hasAttachment(...attachments: number[]) {
        return this.attachments.some(v => attachments.includes(v.id));
    }
}

class CardBuilder extends BaseCostBuilder {
    private _type: CardType = CARD_TYPE.Event;
    private _subtype: CardSubtype[] = [];
    private _tag: CardTag[] = [];
    private _userType: VersionMap<number | WeaponType> = this._createVersionMap();
    private _useCnt: VersionMap<number> = this._createVersionMap();
    private _perCnt: VersionMap<number> = this._createVersionMap();
    private _energy: VersionMap<number> = this._createVersionMap();
    private _anydice: number = 0;
    private _handle: ((card: Card, event: CardBuilderHandleEvent, version: VersionWrapper) => CardBuilderHandleRes | undefined | void) | undefined;
    private _canSelectHero: VersionMap<number> = this._createVersionMap();
    private _canSelectSummon: -1 | 0 | 1 = -1;
    private _canSelectSupport: -1 | 0 | 1 = -1;
    private _isResetUseCnt: boolean = false;
    private _isResetPerCnt: boolean = true;
    private _src: string = '';
    private _explains: string[] = [];
    private _cnt: number = 2;
    private _isUseNightSoul: boolean = false;
    private _readySkillStatus: number = 0;
    private _subtypeCdt: [(ver: VersionWrapper) => boolean, CardSubtype[]][] = [];
    constructor(shareId?: number) {
        super(shareId ?? -1);
        if (shareId == undefined) this._cnt = -2;
    }
    get notInCardPool() {
        return this._cnt == -2;
    }
    get notExist() {
        const version = versionWrap(this._curVersion);
        return version.lt(this._version) && version.lt(this._offlineVersion);
    }
    src(src: string) {
        this._src = src;
        return this;
    }
    explain(...explain: string[]) {
        this._explains.push(...explain);
        return this;
    }
    cnt(cnt: number) {
        this._cnt = cnt;
        return this;
    }
    equipment() {
        this._type = CARD_TYPE.Equipment;
        this._canSelectHero.set(['vlatest', 1]);
        return this;
    }
    weapon(weaponType?: WeaponType) {
        this.subtype(CARD_SUBTYPE.Weapon);
        if (weaponType != undefined) this._userType.set(['vlatest', weaponType]);
        return this.equipment();
    }
    relic() {
        this.subtype(CARD_SUBTYPE.Relic);
        return this.equipment();
    }
    vehicle() {
        this.subtype(CARD_SUBTYPE.Vehicle);
        return this.equipment();
    }
    hexenzirkel(skillIdx?: number, version?: Version) {
        this.subtype(CARD_SUBTYPE.Hexenzirkel);
        return this.talent(skillIdx, version);
    }
    useNightSoul() {
        this._isUseNightSoul = true;
        return this;
    }
    useReadySkill(readySkillStatusId: number) {
        this._readySkillStatus = readySkillStatusId;
        return this;
    }
    /**
     * >=0为技能序号(从0开始)
     * -1为仅装备
     * -2为必须角色出战且战斗行动地装备
     * -3为必须角色出战才能装备
     * -4为战斗行动地装备
     */
    talent(skillIdx: number = -1, version: Version = 'vlatest') {
        if (version == 'vlatest') this.subtype(CARD_SUBTYPE.Talent);
        if (skillIdx != -1) {
            if ((version == 'vlatest' || skillIdx == -2 || skillIdx == -4) && skillIdx != -3) this.subtype(CARD_SUBTYPE.Action);
            this._userType.set([version, skillIdx]);
        }
        return this.equipment();
    }
    userType(hid: number = -1) {
        this._userType.set(['vlatest', hid]);
        return this;
    }
    place() {
        this.subtype(CARD_SUBTYPE.Place);
        return this.support();
    }
    ally() {
        this.subtype(CARD_SUBTYPE.Ally);
        return this.support();
    }
    item() {
        this.subtype(CARD_SUBTYPE.Item);
        return this.support();
    }
    support() {
        this._type = CARD_TYPE.Support;
        return this;
    }
    event(cdt?: (ver: VersionWrapper) => boolean): CardBuilder;
    event(isAction?: boolean): CardBuilder;
    event(isAction: ((ver: VersionWrapper) => boolean) | boolean = false) {
        this._type = CARD_TYPE.Event;
        if (typeof isAction == 'function') return this.subtype(isAction, CARD_SUBTYPE.Action);
        if (isAction) this.subtype(CARD_SUBTYPE.Action);
        return this;
    }
    food() {
        return this.subtype(CARD_SUBTYPE.Food);
    }
    legend() {
        this._cnt = 1;
        return this.subtype(CARD_SUBTYPE.Legend);
    }
    simulanka() {
        return this.subtype(CARD_SUBTYPE.Simulanka);
    }
    resonance() {
        return this.subtype(CARD_SUBTYPE.ElementResonance);
    }
    adventure() {
        this.place();
        return this.subtype(CARD_SUBTYPE.Adventure);
    }
    blessing() {
        this.subtype(CARD_SUBTYPE.Blessing);
        return this.support();
    }
    subtype(...subtypes: CardSubtype[]): CardBuilder;
    subtype(cdt: (ver: VersionWrapper) => boolean, ...subtypes: CardSubtype[]): CardBuilder;
    subtype(cdt: CardSubtype | ((ver: VersionWrapper) => boolean), ...subtypes: CardSubtype[]) {
        if (typeof cdt == 'function') {
            this._subtypeCdt.push([cdt, subtypes]);
            return this;
        }
        this._subtype.push(cdt, ...subtypes);
        return this;
    }
    tag(...tags: CardTag[]) {
        this._tag.push(...tags);
        return this;
    }
    useCnt(useCnt: number, version: Version = 'vlatest') {
        this._useCnt.set([version, useCnt]);
        return this;
    }
    perCnt(perCnt: number, ...version: Version[]) {
        if (version.length == 0) version = ['vlatest'];
        version.forEach(v => this._perCnt.set([v, perCnt]));
        return this;
    }
    energy(energy: number, version: Version = 'vlatest') {
        this._energy.set([version, energy]);
        return this;
    }
    anydice(anydice: number) {
        this._anydice = anydice;
        return this;
    }
    canSelectHero(canSelectHero: number, ...versions: Version[]) {
        if (versions.length == 0) versions = ['vlatest'];
        versions.forEach(v => this._canSelectHero.set([v, canSelectHero]));
        return this;
    }
    canSelectHeroOppo(canSelectHero: number, ...versions: Version[]) {
        if (versions.length == 0) versions = ['vlatest'];
        versions.forEach(v => this._canSelectHero.set([v, -canSelectHero]));
        return this;
    }
    canSelectSummon(canSelectSummon: 0 | 1) {
        this._canSelectSummon = canSelectSummon;
        return this;
    }
    canSelectSupport(canSelectSupport: 0 | 1) {
        this._canSelectSupport = canSelectSupport;
        return this;
    }
    handle(handle: (card: Card, event: CardBuilderHandleEvent, version: VersionWrapper) => CardBuilderHandleRes | undefined | void) {
        this._handle = handle;
        return this;
    }
    isResetUseCnt() {
        this._isResetUseCnt = true;
        return this;
    }
    notResetPerCnt() {
        this._isResetPerCnt = false;
        return this;
    }
    from(id: number) {
        this.variables('from', id);
        return this;
    }
    done() {
        let userType = this._userType.get(this._curVersion, 0);
        if (this._subtype.includes(CARD_SUBTYPE.Weapon)) {
            userType ||= WEAPON_TYPE_CODE_KEY[Math.floor(this._id / 100) % 10 as WeaponTypeCode];
        }
        if (this._type == CARD_TYPE.Support) {
            const handle = this._handle;
            this._handle = (card, event, ver) => {
                event.cmds.getSupport(card.id);
                return { notPreview: true, ...handle?.(card, event, ver) }
            };
        }
        this._subtypeCdt.forEach(([cdt, subtypes]) => cdt(versionWrap(this._curVersion)) && this._subtype.push(...subtypes));
        if (this._subtype.includes(CARD_SUBTYPE.Weapon) || this._subtype.includes(CARD_SUBTYPE.Relic)) {
            const handle = this._handle;
            this._handle = (card, event, ver) => {
                return { notPreview: event.slotUse, ...handle?.(card, event, ver) }
            };
        }
        if (this._tag.includes(CARD_TAG.NonDefeat)) this.variables(CARD_TAG.NonDefeat, 1);
        const description = this._description.get(this._curVersion, '') +
            (this._isUseNightSoul ? '；{vehicle}；所附属角色「夜魂值」为0时，弃置此牌\\；此牌被弃置时，所附属角色结束【夜魂加持】。' : '');
        if (this._isUseNightSoul) {
            const nightSoulId = [, 111141, 112141, 113151, , 115111, 116104, 117092];
            this.explain(`【sts${nightSoulId[ELEMENT_CODE[getElByHid(getHidById(this._id))]]}】`)
        }
        const cost = this._cost.get(this._curVersion, 0);
        const costType = this._costType.get(this._curVersion, DICE_TYPE.Same);
        const useCnt = this._useCnt.get(this._curVersion, -1);
        const perCnt = this._perCnt.get(this._curVersion, 0);
        const energy = this._energy.get(this._curVersion, 0);
        const canSelectHero = this._canSelectHero.get(this._curVersion, 0);
        return new GICard(this._id, this._shareId, this._name, this._version, this._curVersion, description, this._src,
            cost, costType, this._type, this._subtype, userType, this._offlineVersion, this._handle,
            {
                tag: this._tag,
                uct: useCnt,
                pct: perCnt,
                expl: this._explains,
                energy,
                anydice: this._anydice,
                cnt: this._cnt,
                canSelectSummon: this._canSelectSummon,
                canSelectSupport: this._canSelectSupport,
                canSelectHero,
                isResetUct: this._isResetUseCnt,
                isResetPct: this._isResetPerCnt,
                ver: this._curVersion,
                isUseNightSoul: this._isUseNightSoul,
                readySkillStatus: this._readySkillStatus,
                vars: this._variables,
                versionChanges: this.versionChanges,
            });
    }
}

export const card = (shareId?: number) => new CardBuilder(shareId);