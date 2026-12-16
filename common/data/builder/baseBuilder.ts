import { AddDiceSkill, Card, Hero, MinusDiceSkill, Player, PlayerInfo, Skill, Status, Summon, Support, Trigger, VersionWrapper } from "../../../typing.js";
import { CardSubtype, DamageType, DICE_TYPE, DiceCostType, DiceType, ELEMENT_TYPE, ElementType, OFFLINE_VERSION, OfflineVersion, OnlineVersion, PureElementType, STATUS_TYPE, StatusType, SUMMON_TAG, SummonTag, VERSION, Version } from "../../constant/enum.js";
import { MAX_SUPPORT_COUNT } from "../../constant/gameOption.js";
import CmdsGenerator from "../../utils/cmdsGenerator.js";
import { getHidById, getObjById, hasObjById, versionWrap } from "../../utils/gameUtil.js";
import { arrToObj } from "../../utils/utils.js";

export class VersionMap<T> {
    private _map: [VersionWrapper, T][] = [];
    constructor() { }
    set(map: [Version, T], override: boolean = true) {
        const [version, val] = map;
        const value = this._map.find(([ver]) => ver.eq(version));
        if (value) {
            if (override) value[1] = val;
        } else this._map.push([versionWrap(version), val]);
    }
    get(version: Version): T | undefined;
    get(version: Version, defaultValue: T): T;
    get(version: Version, defaultValue?: T): T | undefined {
        if (OFFLINE_VERSION.includes(version as OfflineVersion)) {
            const value = this._map.find(([ver]) => OFFLINE_VERSION.includes(ver.value as OfflineVersion));
            if (value) return value[1];
            version = VERSION[0];
        }
        return this._map.sort(([a], [b]) => a.lt(b.ver) ? -1 : 1).find(([ver]) => ver.gt(version))?.[1] ?? defaultValue;
    }
    get versions() {
        return this._map.filter(([v]) => (Array.from(VERSION) as string[]).includes(v.ver)).map(([v]) => v.ver);
    }
}

export class Entity {
    id: number; // 唯一id
    entityId: number = -1; // 实体id
    name: string; // 名字
    variables: Record<string, number>; // 变量
    constructor(id: number, name: string, options: { uct?: number, pct?: number, vars?: Record<string, number> } = {}) {
        this.id = id;
        this.name = name;
        const { uct = -1, pct = 0, vars = {} } = options;
        this.variables = { ...vars };
        this.setUseCnt(uct);
        this.setPerCnt(pct);
    }
    // 累积点数
    get useCnt() {
        return this.variables.useCnt;
    }
    // 每回合的效果使用次数
    get perCnt() {
        return this.variables.perCnt;
    }
    setEntityId(entityId: number) {
        this.entityId = entityId;
        return this;
    }
    addUseCnt(n?: number, ignoreMax?: boolean): number;
    addUseCnt(n: number | boolean = 1, _ignoreMax: boolean = false): number {
        n = +n;
        this.variables.useCnt += n;
        return this.useCnt;
    }
    addUseCntMax(max: number, n?: number): number {
        this.addUseCnt(n);
        this.variables.useCnt = Math.min(max, this.useCnt);
        return this.useCnt;
    }
    minusUseCnt(n: number = 1, force: boolean = false): number {
        if (force) --this.variables.useCnt;
        else this.variables.useCnt = Math.max(0, this.useCnt - n);
        return this.useCnt;
    }
    setUseCnt(n: number = 0): void {
        this.variables.useCnt = n;
    }
    addPerCnt(n: number = 1): number {
        this.variables.perCnt += n;
        return this.perCnt;
    }
    minusPerCnt(n: number = 1): number {
        this.variables.perCnt -= n;
        return this.perCnt;
    }
    setPerCnt(n: number = 0) {
        this.variables.perCnt = n;
    }
}

export class BaseBuilder {
    protected _versionMaps: VersionMap<any>[] = [];
    protected _curVersion: Version = VERSION[0];
    protected _description: VersionMap<string> = this._createVersionMap();
    protected _variables: Record<string, number> = {};
    protected _createVersionMap<T>() {
        const map = new VersionMap<T>();
        this._versionMaps.push(map);
        return map;
    }
    version(version: Version | undefined) {
        if (version == 'vlatest') version = VERSION[0];
        if (version != undefined) this._curVersion = version;
        return this;
    }
    description(description: string, ...versions: Version[]) {
        if (versions.length == 0) versions = ['vlatest'];
        versions.forEach(v => this._description.set([v, description]));
        return this;
    }
    variables(key: string, value?: number) {
        this._variables[key] = value ?? 0;
        return this;
    }
    get versionChanges() {
        return [...new Set(this._versionMaps.map(map => map.versions).flat())];
    }
}

export class BaseCostBuilder extends BaseBuilder {
    protected _id: number = -1;
    protected _shareId: number;
    protected _name: string = '无';
    protected _version: OnlineVersion = VERSION[0];
    protected _offlineVersion: OfflineVersion | null = null;
    protected _cost: VersionMap<number> = new VersionMap();
    protected _costType: VersionMap<DiceType> = new VersionMap();
    ;
    constructor(shareId: number) {
        super();
        this._shareId = shareId;
        this._version = 'v3.3.0';
    }
    id(id: number) {
        this._id = id;
        return this;
    }
    name(name: string) {
        this._name = name;
        return this;
    }
    since(version: OnlineVersion) {
        this._version = version;
        return this;
    }
    offline(offlineVersion: OfflineVersion) {
        this._offlineVersion = offlineVersion;
        return this;
    }
    cost(cost: number, type: DiceType = DICE_TYPE.Same, version: Version = 'vlatest') {
        this._cost.set([version, cost]);
        this._costType.set([version, type]);
        return this;
    }
    costCryo(cost: number, version?: Version) {
        return this.cost(cost, DICE_TYPE.Cryo, version);
    }
    costHydro(cost: number, version?: Version) {
        return this.cost(cost, DICE_TYPE.Hydro, version);
    }
    costPyro(cost: number, version?: Version) {
        return this.cost(cost, DICE_TYPE.Pyro, version);
    }
    costElectro(cost: number, version?: Version) {
        return this.cost(cost, DICE_TYPE.Electro, version);
    }
    costAnemo(cost: number, version?: Version) {
        return this.cost(cost, DICE_TYPE.Anemo, version);
    }
    costGeo(cost: number, version?: Version) {
        return this.cost(cost, DICE_TYPE.Geo, version);
    }
    costDendro(cost: number, ...versions: Version[]) {
        if (versions.length == 0) versions = ['vlatest'];
        versions.forEach(v => this.cost(cost, DICE_TYPE.Dendro, v));
        return this;
    }
    costSame(cost: number, ...versions: Version[]) {
        if (versions.length == 0) versions = ['vlatest'];
        versions.forEach(v => this.cost(cost, DICE_TYPE.Same, v));
        return this;
    }
    costAny(cost: number, ...versions: Version[]) {
        if (versions.length == 0) versions = ['vlatest'];
        versions.forEach(v => this.cost(cost, DICE_TYPE.Any, v));
        return this;
    }
}

export class ArrayHero extends Array<Hero> {
    fhidx: number = -1;
    constructor(...args: Hero[]) {
        super(...args);
    }
    get frontHidx() {
        const idx = this.findIndex(h => h.isFront);
        return idx == -1 ? this.fhidx : idx;
    }
    get hasHurt() {
        return this.some(h => h.isHurt);
    }
    get hasDeadThisTurn() {
        return this.some(h => h.hp == -1);
    }
    get hasSubHurt() {
        return this.some(h => h.hasSubHurt);
    }
    get validElements() {
        return [...new Set(this.filter(h => h.hp > 0).flatMap(h => h.validElements))];
    }
    get(id: number) {
        return getObjById(this, id) ?? getObjById(this, id, 'entityId') ?? getObjById(this, getHidById(id));
    }
    // 获取所有存活/死亡角色的索引hidx
    allHidxs(options: { isDie?: boolean, isAll?: boolean, startHidx?: number, exclude?: number, cdt?: (h: Hero) => boolean, limit?: number } = {}) {
        const { isDie = false, isAll = false, cdt = () => true, limit = -1, exclude = -1, startHidx = this.frontHidx } = options;
        if (startHidx == -1 || limit == 0) return [];
        const hidxs: number[] = [];
        for (let i = 0; i < this.length; ++i) {
            const hi = (startHidx + i) % this.length;
            const h = this[hi];
            if (isAll || ((isDie ? h.hp <= 0 : h.hp > 0) && exclude != hi && cdt(h))) {
                hidxs.push(hi);
                if (hidxs.length == limit) break;
            }
        }
        return hidxs;
    }
    // 获得出战角色(或按出战顺序前/后的角色)
    getFront(options: { offset?: number, isAll?: boolean } = {}) {
        const { offset = 0, isAll } = options;
        const aliveHidxs = this.allHidxs({ isAll });
        let fidx = aliveHidxs.findIndex(i => i == this.frontHidx);
        if (fidx == -1) {
            aliveHidxs.unshift(this.frontHidx);
            fidx = 0;
        }
        return this[aliveHidxs[(fidx + offset + aliveHidxs.length) % aliveHidxs.length]];
    }
    // 获得距离出战角色最近的hidx
    getNearestHidx(hidx: number = -1) {
        if (hidx == -1) return -1;
        const livehidxs = this.allHidxs();
        let minDistance = livehidxs.length;
        let hidxs: number[] = [];
        for (const hi of livehidxs) {
            const distance = Math.min(Math.abs(hi - hidx), hi + this.length - hidx);
            if (distance == 0) return hi;
            if (distance == minDistance) hidxs.push(hi);
            else if (distance < minDistance) {
                minDistance = distance;
                hidxs = [hi];
            }
        }
        if (hidxs.length == 0) return -1;
        return Math.min(...hidxs);
    }
    // 获取受伤最多的角色的hidxs(最多一个number的数组)
    getMaxHurtHidxs(options: { isBack?: boolean, cdt?: (h: Hero) => boolean } = {}) {
        const { isBack = false, cdt = () => true } = options;
        if (this.frontHidx == -1) return [];
        const maxHurt = Math.max(...this.filter(h => h.hp > 0 && (!isBack || !h.isFront) && cdt(h)).map(h => h.hurtHp));
        if (maxHurt == 0) return isBack ? [] : [this.frontHidx];
        const hidxs: number[] = [];
        for (let i = +isBack; i < this.length; ++i) {
            const hidx = (i + this.frontHidx) % this.length;
            if (this[hidx].hp > 0 && this[hidx].hurtHp == maxHurt) {
                hidxs.push(hidx);
                break;
            }
        }
        return hidxs;
    }
    // 获取受伤最少的角色的hidx(最多一个number的数组)
    getMinHurtHidxs(options: { isBack?: boolean, cdt?: (h: Hero) => boolean } = {}) {
        if (this.frontHidx == -1) return [];
        const { isBack = false, cdt = () => true } = options;
        const minHurt = Math.min(...this.filter(h => h.hp > 0 && (!isBack || !h.isFront) && cdt(h)).map(h => h.hurtHp));
        const hidxs: number[] = [];
        for (let i = 0; i < this.length; ++i) {
            const hidx = (i + this.frontHidx) % this.length;
            if (this[hidx].hp > 0 && this[hidx].hurtHp == minHurt) {
                hidxs.push(hidx);
                break;
            }
        }
        return hidxs;
    }
    // 获取生命值最低角色的hidx(只有一个number的数组)
    getMinHpHidxs(options: { isBack?: boolean, cdt?: (h: Hero) => boolean } = {}) {
        if (this.frontHidx == -1) return [];
        const { isBack = false, cdt = () => true } = options;
        const minHp = Math.min(...this.filter(h => h.hp > 0 && (!isBack || !h.isFront) && cdt(h)).map(h => h.hp));
        const hidxs: number[] = [];
        for (let i = 0; i < this.length; ++i) {
            const hidx = (i + this.frontHidx) % this.length;
            if (this[hidx].hp == minHp) {
                hidxs.push(hidx);
                break;
            }
        }
        return hidxs;
    }
    // 获取生命值最高角色的hidx(只有一个number的数组)
    getMaxHpHidxs() {
        if (this.frontHidx == -1) return [];
        const maxHp = Math.max(...this.filter(h => h.hp > 0).map(h => h.hp));
        const hidxs: number[] = [];
        for (let i = 0; i < this.length; ++i) {
            const hidx = (i + this.frontHidx) % this.length;
            if (this[hidx].hp == maxHp) {
                hidxs.push(hidx);
                break;
            }
        }
        return hidxs;
    }
    // 获得所有后台角色hidx
    getBackHidxs(limit?: number) {
        return this.allHidxs({ exclude: this.frontHidx, limit });
    }
    // 获得下一个后台角色hidx(只有一个number的数组)
    getNextBackHidx() {
        return this.getBackHidxs(1);
    }
    // 判断角色中是否含有且只含有两个元素
    hasOnlyElements(...els: ElementType[]) {
        const elMap = arrToObj<ElementType, boolean>(Object.values(ELEMENT_TYPE), false);
        this.forEach(h => !h.isDie && (elMap[h.element] = true));
        return Object.entries(elMap).every(([el, v]) => v == els.includes(el as ElementType));
    }
    // 是否有角色具有某元素附着
    hasAttach(el: PureElementType) {
        return this.some(h => h.hasAttach(el));
    }
}

export class ArrayStatus extends Array<Status> {
    constructor(...args: Status[]) {
        super(...args);
    }
    get hasSubHurt() {
        return this.some(s => s.summonId != s.id && s.hasType(STATUS_TYPE.Shield, STATUS_TYPE.Barrier));
    }
    filter(predicate: (value: Status, index: number, array: Status[]) => unknown, thisArg?: any): ArrayStatus {
        return super.filter(predicate, thisArg) as ArrayStatus;
    }
    get(id: number): Status | undefined;
    get(type: StatusType): Status | undefined;
    get(id: number | StatusType) {
        if (typeof id == 'number') return getObjById(this, id) ?? getObjById(this, id, 'entityId');
        return this.find(s => s.hasType(id));
    }
    has(...id: number[]): boolean;
    has(...type: StatusType[]): boolean;
    has(...ids: number[] | StatusType[]) {
        if (typeof ids[0] == 'number') return (ids as number[]).some(id => hasObjById(this, id) || hasObjById(this, id, 'entityId'));
        return this.some(s => s.hasType(...ids as StatusType[]));
    }
    getUseCnt(id: number): number;
    getUseCnt(type: StatusType): number;
    getUseCnt(id: number | StatusType) {
        if (typeof id == 'number') return this.get(id)?.useCnt ?? 0;
        return this.get(id)?.useCnt ?? 0;
    }
    clear() {
        this.splice(0, this.length);
    }
}

export class ArraySummon extends Array<Summon> {
    constructor(...args: Summon[]) {
        super(...args);
    }
    get(id: number): Summon | undefined;
    get(tag: SummonTag): Summon | undefined;
    get(id: number | SummonTag) {
        if (typeof id == 'number') return getObjById(this, id) ?? getObjById(this, id, 'entityId');
        return this.find(s => s.hasTag(id));
    }
    has(id: number): boolean;
    has(tag: SummonTag): boolean;
    has(id: number | SummonTag) {
        if (typeof id == 'number') return hasObjById(this, id);
        return this.some(s => s.hasTag(id));
    }
    getUseCnt(id: number) {
        return this.get(id)?.useCnt ?? 0;
    }
    getSimulanka() {
        return this.filter(s => s.hasTag(SUMMON_TAG.Simulanka));
    }
}

export class ArraySupport extends Array<Support> {
    constructor(...args: Support[]) {
        super(...args);
    }
    get(id: number): Support | undefined;
    get(type: CardSubtype): Support | undefined;
    get(id: number | CardSubtype) {
        if (typeof id == 'number') return this.find(s => s.card.id == id || s.entityId == id);
        return this.find(s => s.card.hasSubtype(id));
    }
    has(id: number): boolean;
    has(type: CardSubtype): boolean;
    has(id: number | CardSubtype) {
        if (typeof id == 'number') return this.some(s => s.card.id == id || s.entityId == id);
        return this.some(s => s.card.hasSubtype(id));
    }
    get isFull() {
        return this.length == MAX_SUPPORT_COUNT;
    }
}

export interface EntityHandleEvent {
    pidx: number,
    hero: Hero,
    heros: ArrayHero,
    hidx: number,
    combatStatus: ArrayStatus,
    pile: Card[],
    eheros: ArrayHero,
    ehidx: number,
    eCombatStatus: ArrayStatus,
    epile: Card[],
    hcard: Card | null,
    trigger: Trigger,
    summons: ArraySummon,
    esummons: ArraySummon,
    switchHeroDiceCnt: number,
    isQuickAction: boolean,
    hcards: Card[],
    ehcards: Card[],
    hcardsCnt: number,
    ehcardsCnt: number,
    heal: number[],
    phase: number,
    ephase: number,
    isChargedAtk: boolean,
    isFallAtk: boolean,
    round: number,
    playerInfo: PlayerInfo,
    eplayerInfo: PlayerInfo,
    dices: DiceCostType[],
    dicesCnt: number,
    restDmg: number,
    isSummon: number,
    supports: ArraySupport,
    esupports: ArraySupport,
    isMinusDiceCard: boolean,
    isMinusDiceTalent: boolean,
    minusDiceCard: number,
    dmgedHidx: number,
    dmg: number[],
    allDmg: number,
    getdmg: number[],
    allGetdmg: number,
    hasDmg: boolean,
    selectHeros: number[],
    selectSummon: number,
    selectSupport: number,
    source: number,
    sourceHidx: number,
    talent: Card | null,
    isSelfRound: boolean,
    isSwirlExec: boolean,
    atkHidx: number,
    isFirst: boolean,
    adventureCnt: number,
    random: {
        (max?: number): number;
        <T>(arr: T[], cnt?: number): T[];
    },
    getCardIds: (filter?: (card: Card) => boolean) => number[],
    skill?: Skill,
    sourceStatus?: Status,
    dmgElement?: DamageType,
    sourceSummon?: Summon,
}

export interface EntityBuilderHandleEvent extends EntityHandleEvent {
    isMinusDiceWeapon: boolean,
    isMinusDiceRelic: boolean,
    isMinusDiceVehicle: boolean,
    isMinusDiceSkill: boolean,
    minusDiceSkill: number[][],
    cmds: CmdsGenerator,
    eDmgedHero: Hero,
}

export interface EntityHandleRes {
    support?: (number | [number, ...any])[] | number,
    supportOppo?: (number | [number, ...any])[] | number,
    cmds?: CmdsGenerator,
    execmds?: CmdsGenerator,
    triggers?: Trigger[],
    status?: (number | [number, ...any])[] | number,
    statusOppo?: (number | [number, ...any])[] | number,
    summon?: (number | [number, ...any])[] | number,
    summonOppo?: (number | [number, ...any])[] | number,
    addDmg?: number,
    addPdmg?: number,
    addDmgType1?: number,
    addDmgType2?: number,
    addDmgType3?: number,
    addDmgCdt?: number,
    addDiceHero?: number,
    addDiceSkill?: AddDiceSkill,
    addDiceCard?: number,
    getDmg?: number,
    multiDmgCdt?: number,
    minusDiceSkill?: MinusDiceSkill,
    minusDiceCard?: number,
    minusDiceCardEl?: ElementType,
    minusDiceHero?: number,
    attachEl?: PureElementType,
    hidxs?: number[],
    isValid?: boolean,
    element?: DamageType,
    cnt?: number,
    restDmg?: number,
    isAddTask?: boolean,
    notPreview?: boolean,
    forcePreview?: boolean,
    summonCnt?: number[][],
    isQuickAction?: boolean,
    isOrTrigger?: boolean,
    isTrigger?: boolean,
    isAfterSkill?: boolean,
    isPriority?: boolean,
    isImmediate?: boolean,
    notLog?: boolean,
    exec?: () => void,
}

export type InputHandle<T extends {}> = Partial<T> & {
    pidx: number,
    players: Player[],
    random: {
        (max?: number): number;
        <T>(arr: T[], cnt?: number): T[];
    },
    getCardIds: (filter?: (card: Card) => boolean) => number[],
};
