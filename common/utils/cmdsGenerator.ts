import { Card, Cmd, Cmds, Status, Summon, Trigger } from "../../typing";
import { CMD_MODE, CardSubtype, CardTag, DamageType, DiceCostType, ELEMENT_TYPE, ElementType, SkillType } from "../constant/enum.js";
import { convertToArray, isCdt } from "./utils.js";

const getCardFilter = (subtype?: CardSubtype | CardSubtype[], cardTag?: CardTag | CardTag[], cardAttachment?: number | number[]) => {
    if (!subtype && !cardTag && !cardAttachment) return;
    const nsubtype = convertToArray(subtype);
    const ncardTag = convertToArray(cardTag);
    const ncardAttachment = convertToArray(cardAttachment);
    return (card: Card, idx?: number) => {
        if (idx == undefined) {
            return nsubtype.length > 0 && card.hasSubtype(...nsubtype) ||
                ncardTag.length > 0 && card.hasTag(...ncardTag) ||
                ncardAttachment.length > 0 && card.hasAttachment(...ncardAttachment);
        }
        return card.hasSubtype(nsubtype[idx]) || card.hasTag(ncardTag[idx]) || card.hasAttachment(ncardAttachment[idx]);
    }
}

export default class CmdsGenerator {
    value: Cmds[];
    private _curGroup: string = 'default';
    private _group: Record<string, Cmds[]> = { default: [] };
    private _addType: 'push' | 'unshift' = 'push';
    constructor(cmds?: Cmds | Cmds[] | CmdsGenerator) {
        if (cmds == undefined) this.value = [];
        else if (cmds instanceof CmdsGenerator) this.value = [...cmds.value];
        else this.value = convertToArray(cmds);
    }
    static get ins() {
        return new CmdsGenerator();
    }
    get isUseSkill() {
        return this.value.some(({ cmd, cnt = 0 }) => cmd == 'useSkill' && cnt > 0);
    }
    get length() {
        return this.value.length;
    }
    get isEmpty() {
        return this.value.length == 0;
    }
    get notEmpty() {
        return this.value.length > 0;
    }
    get unshift() {
        this._addType = 'unshift';
        return this;
    }
    get push() {
        this._addType = 'push';
        return this;
    }
    get isSwitch() {
        return this.value.some(({ cmd }) => cmd.includes('switch'));
    }
    get hasDamage() {
        return this.hasCmds('heal', 'addMaxHp', 'revive') || this.getCmd('attack', 'cnt') != undefined;
    }
    get isPriority() {
        return this.value.some(({ cmd, mode }) => cmd == 'attack' && mode == CMD_MODE.IsPriority);
    }
    get res() {
        this._addType = 'push';
        this.group();
        return undefined;
    }
    get after() {
        return this.group('after');
    }
    private _add(...cmd: Cmds[]) {
        if (this._addType == 'push') this.value.push(...cmd);
        else this.value.unshift(...cmd);
    }
    getDice(cnt: number, options: { element?: (DiceCostType | 'Physical') | (DiceCostType | 'Physical')[], mode?: number, frontOffset?: 1 | -1 } = {}) {
        const { element, mode, frontOffset } = options;
        if (element == ELEMENT_TYPE.Physical) return this;
        this._add({
            cmd: 'getDice',
            cnt,
            element,
            mode,
            hidxs: isCdt(frontOffset && mode == CMD_MODE.FrontHero, [frontOffset!]),
        });
        return this;
    }
    getCard(cnt: number, options: {
        subtype?: CardSubtype | CardSubtype[], cardTag?: CardTag | CardTag[], cardAttachment?: number | number[],
        card?: Card | (Card | number)[] | number, exclude?: number | number[], include?: number | number[],
        isOppo?: boolean, isFromPile?: boolean, until?: boolean, mode?: number, cardFilter?: (card: Card) => boolean,
    } = {}) {
        const { subtype, cardTag, card, exclude, include, isOppo, isFromPile, until, mode, cardAttachment, cardFilter } = options;
        this._add({
            cmd: 'getCard',
            cnt,
            card,
            hidxs: convertToArray(isCdt(subtype || cardTag, exclude, include)),
            isOppo,
            isAttach: isCdt(card || subtype || cardTag || cardAttachment || !!cardFilter, isFromPile),
            mode,
            status: +!!until,
            cardFilter: cardFilter ?? getCardFilter(subtype, cardTag, cardAttachment),
        });
        return this;
    }
    getEnergy(cnt: number, options: { hidxs?: number | number[], isOppo?: boolean, isSp?: boolean } = {}) {
        if (cnt == 0) return this;
        let { hidxs, isOppo, isSp: isAttach } = options;
        hidxs = hidxs != undefined ? convertToArray(hidxs) : hidxs;
        this._add({ cmd: 'getEnergy', cnt, hidxs, isOppo, isAttach });
        return this;
    }
    heal(cnt?: number, options: { hidxs?: number | number[], isOrder?: boolean, notPreHeal?: boolean, isOppo?: boolean, target?: number } = {}) {
        let { hidxs, isOrder, notPreHeal: isAttach, isOppo, target } = options;
        hidxs = hidxs != undefined ? convertToArray(hidxs) : hidxs;
        if (hidxs?.length != 0) this._add({ cmd: 'heal', cnt, hidxs, mode: target ?? isCdt(isOrder, CMD_MODE.ByOrder), isAttach, isOppo });
        return this;
    }
    revive(cnt: number, hidxs?: number | number[]) {
        hidxs = hidxs != undefined ? convertToArray(hidxs) : hidxs;
        this._add({ cmd: 'revive', cnt, hidxs });
        return this;
    }
    addMaxHp(cnt: number, hidxs?: number | number[], isOrder?: boolean) {
        hidxs = hidxs != undefined ? convertToArray(hidxs) : hidxs;
        if (hidxs?.length != 0) this._add({ cmd: 'addMaxHp', cnt, hidxs, mode: isCdt(isOrder, CMD_MODE.ByOrder) });
        return this;
    }
    getStatus(status: number | (number | Status | [number, ...any[]])[] | undefined, options: {
        hidxs?: number | number[], isOppo?: boolean, isPriority?: boolean, mode?: number, cnt?: number,
        card?: number | number[], cardFilter?: (card: Card) => boolean,
    } = {}) {
        let { hidxs, isOppo, isPriority, mode = isCdt(isPriority, CMD_MODE.IsPriority), cnt, card, cardFilter } = options;
        hidxs = hidxs != undefined ? convertToArray(hidxs) : hidxs;
        if (card) cardFilter ??= c => convertToArray(card).some(tc => tc == c.id || tc == c.entityId);
        if (status != undefined) this._add({ cmd: 'getStatus', status, hidxs, isOppo, mode, cnt, cardFilter });
        return this;
    }
    getSummon(summon: number | (number | Summon | [number, ...any[]])[] | undefined, options: { isOppo?: boolean, destroy?: number } = {}) {
        const { isOppo, destroy } = options;
        if (summon != undefined) this._add({ cmd: 'getSummon', summon, isOppo, mode: destroy });
        return this;
    }
    getSupport(support: number | (number | [number, ...any[]])[] | undefined, options: { isOppo?: boolean } = {}) {
        const { isOppo } = options;
        if (support != undefined) this._add({ cmd: 'getSupport', summon: support, isOppo });
        return this;
    }
    destroySummon(options: { cnt?: number, isOppo?: boolean, summon?: number } = {}) {
        const { cnt = 1, isOppo, summon } = options;
        this._add({ cmd: 'destroySummon', cnt, isOppo, summon });
        return this;
    }
    reroll(cnt: number) {
        this._add({ cmd: 'reroll', cnt });
        return this;
    }
    switchTo(hidx?: number, isOppo?: boolean) {
        if (hidx != undefined) this._add({ cmd: 'switch-to', hidxs: [hidx], isOppo });
        return this;
    }
    switchBefore(isOppo?: boolean) {
        this._add({ cmd: 'switch-before', isOppo });
        return this;
    }
    switchAfter(isOppo?: boolean) {
        this._add({ cmd: 'switch-after', isOppo });
        return this;
    }
    attach(options: { element?: ElementType | ElementType[], hidxs?: number | number[], isOppo?: boolean, remove?: boolean } = {}) {
        let { element, hidxs, isOppo, remove } = options;
        hidxs = hidxs != undefined ? convertToArray(hidxs) : hidxs;
        this._add({ cmd: 'attach', element, hidxs, isOppo, isAttach: remove });
        return this;
    }
    removeAttach(element?: ElementType | ElementType[], options: { hidxs?: number | number[], isOppo?: boolean } = {}) {
        return this.attach({ ...options, element, remove: true });
    }
    attack(damage?: number, element?: DamageType | DamageType[], options: {
        hidxs?: number | number[], isOppo?: boolean, isPriority?: boolean, isOrder?: boolean, target?: number,
    } = {}) {
        let { hidxs, isOppo, isPriority, isOrder, target: status } = options;
        hidxs = hidxs != undefined ? convertToArray(hidxs) : hidxs;
        if (hidxs?.length == 0) return this;
        const mode = isOrder ? CMD_MODE.ByOrder : isPriority ? CMD_MODE.IsPriority : 0;
        // isAttach 为 order 和 priority 同时生效时的标记
        this._add({ cmd: 'attack', cnt: damage, element, hidxs, isOppo, mode, status, isAttach: isPriority && isOrder });
        return this;
    }
    changeDice(options: { cnt?: number, element?: DiceCostType, isFront?: boolean } = {}) {
        const { cnt, element, isFront } = options;
        this._add({ cmd: 'changeDice', cnt, element, mode: isCdt(isFront, CMD_MODE.FrontHero) });
        return this;
    }
    changeCard() {
        this._add({ cmd: 'changeCard' });
        return this;
    }
    changeSummon(changedSmnIdOrIdx: number, newSmnId: number) {
        this._add({ cmd: 'changeSummon', cnt: newSmnId, hidxs: [changedSmnIdOrIdx] });
        return this;
    }
    changePattern(changedHidx: number, newHid: number) {
        this._add({ cmd: 'changePattern', cnt: newHid, hidxs: [changedHidx] });
        return this;
    }
    useSkill(options: {
        skillId?: number, skillType?: SkillType, isOppo?: boolean, selectSummon?: number,
        summonTrigger?: Trigger | Trigger[], hidx?: number, autoUse?: boolean,
    }) {
        const { skillId, skillType, isOppo, selectSummon = -1, summonTrigger, hidx, autoUse } = options;
        this._add({
            cmd: 'useSkill',
            cnt: skillType ?? skillId ?? -1,
            trigger: summonTrigger,
            hidxs: isCdt(selectSummon > -1, [selectSummon]),
            status: hidx,
            isOppo,
            isAttach: autoUse,
        });
        return this;
    }
    summonTrigger(options: { selectSummon?: number | number[], trigger?: Trigger | Trigger[], isOppo?: boolean, isRandom?: boolean, isAll?: boolean } = {}) {
        const { selectSummon, trigger = 'phase-end', isOppo, isRandom, isAll } = options;
        const mode = isCdt(isRandom, CMD_MODE.Random, isCdt(isAll, CMD_MODE.ByOrder));
        this._add({ cmd: 'summonTrigger', hidxs: convertToArray(selectSummon), trigger, isOppo, mode })
        return this;
    }
    getSkill(hidx: number, skillId: number, skidx: number) {
        this._add({ cmd: 'getSkill', cnt: skillId, hidxs: [hidx], mode: skidx });
        return this;
    }
    loseSkill(hidx: number, skidx: number) {
        this._add({ cmd: 'loseSkill', hidxs: [hidx], mode: skidx });
        return this;
    }
    changeSkill(hidx: number, skillId: number, skidx: number) {
        return this.loseSkill(hidx, skidx).getSkill(hidx, skillId, skidx);
    }
    addCard(cnt: number, card: Card | (Card | number)[] | number,
        options: {
            scope?: number, isRandom?: boolean, isNotPublic?: boolean,
            addTo?: number, isOppo?: boolean, isBottom?: boolean,
        } = {}
    ) {
        const { scope, isRandom = true, isNotPublic, addTo, isOppo, isBottom } = options;
        const hidx = isBottom ? -cnt : (addTo ?? scope);
        this._add({
            cmd: 'addCard',
            cnt: cnt * (addTo ? -1 : 1),
            hidxs: isCdt(hidx != undefined, [hidx!]),
            isAttach: !isRandom,
            card,
            mode: isCdt(isNotPublic, CMD_MODE.IsNotPublic),
            isOppo,
        });
        return this;
    }
    discard(options: {
        cnt?: number, card?: Card | (Card | number)[] | number, isOppo?: boolean,
        notTrigger?: boolean, cidxs?: number[], mode?: number, isRandom?: boolean,
    }) {
        const { cnt, card, isOppo, notTrigger: isAttach, cidxs: hidxs, mode, isRandom } = options;
        if (cnt != 0) this._add({ cmd: 'discard', cnt, card, isOppo, isAttach, hidxs, mode, status: isCdt(isRandom, 1) });
        return this;
    }
    stealCard(cnt: number, mode: number) {
        this._add({ cmd: 'stealCard', cnt, mode });
        return this;
    }
    putCard(options: { card?: Card | (Card | number)[] | number, cnt?: number, mode?: number, isOppo?: boolean, isOnPileTop?: boolean } = {}) {
        const { card, cnt = 0, mode, isOppo, isOnPileTop } = options;
        this._add({ cmd: 'putCard', card, cnt, mode, isOppo, isAttach: isOnPileTop });
        return this;
    }
    pickCard(cnt: number, mode: number, options: {
        card?: number[], subtype?: CardSubtype | CardSubtype[], cardTag?: CardTag | CardTag[], isSpecify?: boolean,
    } = {}) {
        const { card, subtype, cardTag, isSpecify: isAttach } = options;
        this._add({ cmd: 'pickCard', cnt, card, mode, cardFilter: getCardFilter(subtype, cardTag), isAttach });
        return this;
    }
    equip(hidxs: number | number[], card?: Card | number, isOppo?: boolean) {
        hidxs = convertToArray(hidxs);
        if (card != undefined) this._add({ cmd: 'equip', hidxs, card, isOppo });
        return this;
    }
    exchangePos(hidx1: number, hidx2: number = -1) {
        this._add({ cmd: 'exchangePos', hidxs: [hidx1, hidx2] });
        return this;
    }
    exchangeHandCards() {
        this._add({ cmd: 'exchangeHandCards' });
        return this;
    }
    consumeNightSoul(hidx?: number, cnt: number = 1) {
        const hidxs = hidx != undefined ? convertToArray(hidx) : hidx;
        this._add({ cmd: 'consumeNightSoul', cnt, hidxs });
        return this;
    }
    getNightSoul(cnt: number = 1, hidx?: number) {
        this._add({ cmd: 'getNightSoul', hidxs: hidx != undefined ? [hidx] : undefined, cnt });
        return this;
    }
    consumeDice(diceSelect?: boolean[] | number) {
        this._add({ cmd: 'consumeDice', hidxs: typeof diceSelect == 'number' ? [-diceSelect] : diceSelect?.map(Number) });
        return this;
    }
    convertCard(eid: number, cid: number) {
        this._add({ cmd: 'convertCard', hidxs: [eid, cid] });
        return this;
    }
    convertSupport(eid: number, cid: number) {
        this._add({ cmd: 'convertSupport', hidxs: [eid, cid] });
        return this;
    }
    adventure() {
        this._add({ cmd: 'adventure' });
        return this;
    }
    useCard(options: {
        card?: Card | number, mode?: number, subtype?: CardSubtype | CardSubtype[], cardTag?: CardTag | CardTag[],
        cardAttachment?: number | number[], cardFilter?: (card: Card) => boolean,
    } = {}) {
        const { card, mode, subtype, cardTag, cardAttachment, cardFilter = getCardFilter(subtype, cardTag, cardAttachment) } = options;
        this._add({ cmd: 'useCard', card, mode, cardFilter });
        return this;
    }
    addUseCnt(options: { summon?: number | number[], status?: number | number[], cnt?: number, ignoreMax?: boolean } = {}) {
        const { summon, status, cnt = 1, ignoreMax } = options;
        this._add({ cmd: 'modifyUseCnt', status, summon, cnt, isAttach: ignoreMax });
        return this;
    }
    consumeUseCnt(options: { summon?: number, status?: number, attachment?: number | number[], cnt?: number } = {}) {
        const { summon, status, attachment, cnt = 1 } = options;
        this._add({ cmd: 'modifyUseCnt', status: status ?? attachment, summon, cnt: -Math.abs(cnt), isAttach: !!attachment });
        return this;
    }
    callback(cb: (cmds: CmdsGenerator, cards?: Card[]) => void) {
        if (this.value.length > 0) this.value[this.value.length - 1].callback = cb;
        return this;
    }
    addCmds(cmds?: Cmds | Cmds[] | CmdsGenerator) {
        if (cmds != undefined) this._add(...(Array.isArray(cmds) ? cmds : cmds instanceof CmdsGenerator ? cmds.value : [cmds]));
        return this;
    }
    hasCmds(...cmds: Cmd[]) {
        return this.value.some(({ cmd }) => cmds.includes(cmd));
    }
    filterCmds(...cmds: Cmd[]) {
        return this.value.filter(({ cmd }) => cmds.includes(cmd));
    }
    getCmd(cmd1: Cmd): Cmds | undefined;
    getCmd<T extends keyof Cmds>(cmd1: Cmd, attr: T): Cmds[T] | undefined;
    getCmd(cmd1: Cmd, attr?: keyof Cmds) {
        const cmd = this.value.find(({ cmd }) => cmd == cmd1);
        if (!attr) return cmd;
        return cmd?.[attr];
    }
    repeat(cnt: number = 1) {
        if (this.value.length > 0) {
            const cmds = this.value[this.value.length - 1];
            for (let i = 0; i < cnt; ++i) this._add({ ...cmds });
        }
        return this;
    }
    reverse() {
        this.value.reverse();
        return this;
    }
    clear() {
        this.value = [];
        this._addType = 'push';
        return this;
    }
    group(name: string = 'default') {
        if (this._curGroup == name) return this;
        this._group[this._curGroup] = [...this.value];
        this.value = [...this._group[name] ?? []];
        this._curGroup = name;
        return this;
    }
}