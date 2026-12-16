import { Card, Hero, Player, PlayerInfo, Skill, Status, Summon, Support, Trigger } from "../../typing";
import { CARD_SUBTYPE, COST_TYPE, DICE_COST_TYPE, DICE_TYPE, DICE_TYPE_CODE_KEY, DiceCostType, DiceCostTypeCode, ELEMENT_CODE_KEY, ElementCode, ElementType, OFFLINE_VERSION, OfflineVersion, PHASE, VERSION, Version } from "../constant/enum.js";
import { NULL_HERO } from "../constant/init.js";
import { DICE_WEIGHT, SKILL_TYPE_NAME } from "../constant/UIconst.js";
import { Entity, EntityBuilderHandleEvent, EntityHandleEvent, InputHandle } from "../data/builder/baseBuilder.js";
import { arrToObj, objToArr } from "./utils.js";

// 检查骰子是否合法
export const checkDices = (dices: DiceCostType[], options: { card?: Card, skill?: Skill, heroSwitchDice?: number } = {}): boolean => {
    const { card, skill, heroSwitchDice = -1 } = options;
    const diceLen = dices.length;
    const diceCnt = arrToObj<DiceCostType, number>(Object.values(DICE_COST_TYPE), 0);
    dices.forEach(d => ++diceCnt[d]);
    const diceCntArr = objToArr(diceCnt);
    const typeCnt = diceCntArr.filter(([v, n]) => v != DICE_COST_TYPE.Omni && n > 0).length;
    if (card) { // 选择卡所消耗的骰子
        const { cost, costType: rawCostType, anydice, costChange, costChanges, variables: { cardDiceType } } = card;
        const costType = cardDiceType != undefined ? DICE_TYPE_CODE_KEY[cardDiceType as DiceCostTypeCode] : rawCostType;
        if (diceLen != cost + anydice - costChange) return false;
        if (costType == DICE_TYPE.Any) return true;
        if (costType != DICE_TYPE.Same) {
            const elDiceValid = diceCnt[costType] + diceCnt[DICE_COST_TYPE.Omni] >= cost - costChanges[0] - costChanges[2];
            const anyDiceValid = diceCntArr.reduce((a, [, b]) => a + b, 0) - cost + costChange == anydice;
            return elDiceValid && anyDiceValid;
        }
        return !(typeCnt > 2 || (typeCnt == 2 && diceCnt[DICE_COST_TYPE.Omni] == 0));
    }
    if (skill) { // 选择技能所消耗的骰子
        const [elDice, anyDice] = skill.cost;
        const [elMinus, anyMinus] = skill.costChange;
        if (diceLen != elDice.cnt + anyDice.cnt - elMinus - anyMinus) return false;
        if (elDice.type != COST_TYPE.Same || elDice.cnt == 0) {
            const elDiceValid = elDice.cnt == 0 || (elDice.type != COST_TYPE.Same && diceCnt[elDice.type] + diceCnt[DICE_COST_TYPE.Omni] >= elDice.cnt - elMinus);
            const anyDiceValid = diceCntArr.reduce((a, b) => a + b[1], 0) - elDice.cnt + elMinus == anyDice.cnt - anyMinus;
            return elDiceValid && anyDiceValid;
        }
        return !(typeCnt > 2 || (typeCnt == 2 && diceCnt[DICE_COST_TYPE.Omni] == 0));
    }
    if (heroSwitchDice > -1) { // 切换角色所消耗的骰子
        return diceLen == heroSwitchDice;
    }
    return false;
}

// 是否含有某id
export const hasObjById = <T extends { id: number }, U extends keyof T>(obj: T[] | undefined, value: T[U], key: U = 'id' as U) => {
    return !!obj?.some(o => o[key] == value);
}

// 找出含有某id的对象
export const getObjById = <T extends { id: number }, U extends keyof T>(obj: T[] | undefined, value: T[U], key: U = 'id' as U): T | undefined => {
    return obj?.find(o => o[key] == value);
}

// 找出某id所在队列序号
export const getObjIdxById = <T extends { id: number }, U extends keyof T>(obj: T[] | undefined, value: T[U], key: U = 'id' as U): number => {
    return obj?.findIndex(o => o[key] == value) ?? -1;
}

// 根据id提取角色id
export const getHidById = (id?: number): number => {
    if (id == undefined) return -1;
    const [first] = id.toString();
    if (first != '1' && first != '2') return 0;
    return Math.floor(id / 10) % 1e4;
};

// 根据角色id获取元素
export const getElByHid = (hid: number): ElementType => ELEMENT_CODE_KEY[Math.floor(hid / 100) % 10 as ElementCode];

// 根据角色id获取天赋id
export const getTalentIdByHid = (hid: number, idx: number = 1): number => {
    if (hid == 2602) return 226022;
    return +`2${hid}${idx}`;
}
// 根据特技卡id获取特技技能id
export const getVehicleIdByCid = (cid: number): number => {
    const SpecialCard: Record<number, number> = {
        112142: 1121422,
        313006: 3130063,
        313009: 3130092,
    };
    return SpecialCard[cid] ?? +`${cid}1`;
}

// 获取排序后的骰子
export const getSortedDices = (dices: DiceCostType[]) => {
    const diceCnt = arrToObj(DICE_WEIGHT, 0);
    dices.forEach(d => ++diceCnt[d]);
    return objToArr(diceCnt)
        .sort((a, b) => b[1] * +(b[0] != DICE_COST_TYPE.Omni) - a[1] * +(a[0] != DICE_COST_TYPE.Omni) || DICE_WEIGHT.indexOf(a[0]) - DICE_WEIGHT.indexOf(b[0]))
        .flatMap(([d, cnt]) => new Array<DiceCostType>(cnt).fill(d));
}

// 获取衍生物的父id(递归寻找追溯至card/hero)
export const getDerivantParentId = (id: number, dict: Record<number, number>) => {
    let parentId = dict[id];
    while (dict[parentId] != undefined) {
        parentId = dict[parentId];
    }
    return parentId;
}

// 比较版本大小
export const compareVersion = (v1: Version, v2: Version | null) => {
    if (v1 === v2) return 0;
    if (v2 === null || OFFLINE_VERSION.includes(v1 as OfflineVersion) != OFFLINE_VERSION.includes(v2 as OfflineVersion)) {
        return -1;
    }
    if (v1 === 'vlatest') return 1;
    if (v2 === 'vlatest') return -1;
    const v1s = v1.slice(1).split('.').map(Number);
    const v2s = v2.slice(1).split('.').map(Number);
    for (let i = 0; i < v1s.length; ++i) {
        if (v1s[i] > v2s[i]) return 1;
        if (v1s[i] < v2s[i]) return -1;
    }
    return 0;
}

// 比较版本大小
export const versionWrap = (curVersion: Version) => {
    return {
        ver: curVersion,
        value: curVersion == 'vlatest' ? VERSION[0] : curVersion,
        isOffline: OFFLINE_VERSION.includes(curVersion as OfflineVersion),
        lt: (ver: Version | null) => compareVersion(curVersion, ver) < 0,
        lte: (ver: Version | null) => compareVersion(curVersion, ver) <= 0,
        gt: (ver: Version | null) => compareVersion(curVersion, ver) > 0,
        gte: (ver: Version | null) => compareVersion(curVersion, ver) >= 0,
        eq: (ver: Version | null) => compareVersion(curVersion, ver) == 0,
        range: (ver1: Version | null, ver2: Version | null) => compareVersion(curVersion, ver1) >= 0 && compareVersion(curVersion, ver2) < 0,
    }
}

// 将玩家信息对象转换为字符串
export const playerToString = (player: Player, prefixSpace: number = 1) => {
    const prefix = '  '.repeat(prefixSpace);
    const prefix1 = '  '.repeat(prefixSpace + 1);
    return `${prefix}{\n`
        + `${prefix1}name: ${player.name}\n`
        + `${prefix1}id: ${player.id}\n`
        + `${prefix1}pidx: ${player.pidx}\n`
        + `${prefix1}hidx: ${player.hidx}\n`
        + `${prefix1}phase: ${Object.keys(PHASE)[player.phase]}\n`
        + `${prefix1}isOffline: ${player.isOffline}\n`
        + `${prefix1}canAction: ${player.canAction}\n`
        + `${prefix1}isFallAtk: ${player.isFallAtk}\n`
        + `${prefix1}isChargedAtk: ${player.isChargedAtk}\n`
        + `${prefix1}dice: ${player.dice.map(d => `[${d}]`).join('')}\n`
        + `${prefix1}rollCnt: ${player.rollCnt}\n`
        + `${prefix1}status: ${player.status}\n`
        + `${prefix1}handCards: ${player.handCards.map(c => `[${c.name}](${c.entityId})${c.attachments.length ? `(${c.attachments.map(a => `${a.name}[${a.useCnt}]`).join('')})` : ''}`).join('')}\n`
        + `${prefix1}pile: ${player.pile.map(c => `[${c.name}]${c.attachments.length ? `(${c.attachments.map(a => `${a.name}[${a.useCnt}]`).join('')})` : ''}`).join('')}\n`
        + `${prefix1}playerInfo: ${playerInfoToString(player.playerInfo, prefixSpace + 2)}\n`
        + `${prefix1}combatStatus: [\n`
        + `${player.combatStatus.map(s => statusToString(s, prefixSpace + 2)).join('') || prefix1 + '  \n'}`
        + `${prefix1}]\n`
        + `${prefix1}heros: [\n`
        + `${player.heros.map(s => heroToString(s, prefixSpace + 2)).join('') || prefix1 + '  \n'}`
        + `${prefix1}]\n`
        + `${prefix1}summons: [\n`
        + `${player.summons.map(s => summonToString(s, prefixSpace + 2)).join('') || prefix1 + '  \n'}`
        + `${prefix1}]\n`
        + `${prefix1}supports: [\n`
        + `${player.supports.map(s => supportToString(s, prefixSpace + 2)).join('') || prefix1 + '  \n'}`
        + `${prefix1}]\n`
        + `${prefix}}\n`;
}

export const playerInfoToString = (playerInfo: PlayerInfo, prefixSpace: number = 1) => {
    const prefix = '  '.repeat(prefixSpace - 1);
    const prefix1 = '  '.repeat(prefixSpace);
    return `{\n`
        + `${prefix1}isUsedLegend: ${playerInfo.isUsedLegend}\n`
        + `${prefix1}relicCnt: ${playerInfo.relicCnt}\n`
        + `${prefix1}relicTypeCnt: ${playerInfo.relicTypeCnt}\n`
        + `${prefix1}weaponCnt: ${playerInfo.weaponCnt}\n`
        + `${prefix1}weaponTypeCnt: ${playerInfo.weaponTypeCnt}\n`
        + `${prefix1}talentCnt: ${playerInfo.talentCnt}\n`
        + `${prefix1}talentTypeCnt: ${playerInfo.talentTypeCnt}\n`
        + `${prefix1}usedCardIds: ${playerInfo.usedCardIds}\n`
        + `${prefix1}destroyedSupport: ${playerInfo.destroyedSupport}\n`
        + `${prefix1}destroyedSummon: ${playerInfo.destroyedSummon}\n`
        + `${prefix1}oppoGetElDmgType: ${playerInfo.oppoGetElDmgType.toString(2).padStart(7, '0')}\n`
        + `${prefix1}discardCnt: ${playerInfo.discardCnt}\n`
        + `${prefix1}reconcileCnt: ${playerInfo.reconcileCnt}\n`
        + `${prefix1}discardIds: ${playerInfo.discardIds}\n`
        + `${prefix1}initCardIds: ${playerInfo.initCardIds}\n`
        + `${prefix1}usedCardCnt: ${playerInfo.usedCardCnt}\n`
        + `${prefix}}`;
}

export const statusToString = (sts: Status, prefixSpace: number = 1) => {
    const prefix = '  '.repeat(prefixSpace);
    const prefix1 = '  '.repeat(prefixSpace + 1);
    return `${prefix}{\n`
        + `${prefix1}name: ${sts.name}\n`
        + `${prefix1}id: ${sts.id}\n`
        + `${prefix1}entityId: ${sts.entityId}\n`
        + `${prefix1}useCnt: ${sts.useCnt}\n`
        + `${prefix1}perCnt: ${sts.perCnt}\n`
        + `${prefix1}maxCnt: ${sts.maxCnt}\n`
        + `${prefix1}roundCnt: ${sts.roundCnt}\n`
        + `${prefix1}addCnt: ${sts.addCnt}\n`
        + `${prefix1}type: ${sts.type}\n`
        + `${prefix1}isTalent: ${sts.isTalent}\n`
        + `${prefix1}variables: [${JSON.stringify(sts.variables)}]\n`
        + `${prefix}}\n`;
}

export const summonToString = (smn: Summon, prefixSpace: number = 1) => {
    const prefix = '  '.repeat(prefixSpace);
    const prefix1 = '  '.repeat(prefixSpace + 1);
    return `${prefix}{\n`
        + `${prefix1}name: ${smn.name}\n`
        + `${prefix1}id: ${smn.id}\n`
        + `${prefix1}entityId: ${smn.entityId}\n`
        + `${prefix1}useCnt: ${smn.useCnt}\n`
        + `${prefix1}maxUse: ${smn.maxUse}\n`
        + `${prefix1}perCnt: ${smn.perCnt}\n`
        + `${prefix1}damage: ${smn.damage}\n`
        + `${prefix1}element: ${smn.element}\n`
        + `${prefix1}pdmg: ${smn.pdmg}\n`
        + `${prefix1}tags: ${smn.tag}\n`
        + `${prefix1}shieldOrHeal: ${smn.shieldOrHeal}\n`
        + `${prefix1}isDestroy: ${smn.isDestroy}\n`
        + `${prefix1}isTalent: ${smn.isTalent}\n`
        + `${prefix1}variables: [${JSON.stringify(smn.variables)}]\n`
        + `${prefix}}\n`;
}

export const supportToString = (spt: Support, prefixSpace: number = 1) => {
    const prefix = '  '.repeat(prefixSpace);
    const prefix1 = '  '.repeat(prefixSpace + 1);
    return `${prefix}{\n`
        + `${prefix1}name: ${spt.name}\n`
        + `${prefix1}id: ${spt.id}\n`
        + `${prefix1}entityId: ${spt.entityId}\n`
        + `${prefix1}useCnt: ${spt.useCnt}\n`
        + `${prefix1}perCnt: ${spt.perCnt}\n`
        + `${prefix1}type: ${spt.type}\n`
        + `${prefix1}heal: ${spt.healOrDmg}\n`
        + `${prefix1}variables: [${JSON.stringify(spt.variables)}]\n`
        + `${prefix}}\n`;
}

export const heroToString = (hero: Hero, prefixSpace: number = 1) => {
    const prefix = '  '.repeat(prefixSpace);
    const prefix1 = '  '.repeat(prefixSpace + 1);
    return `${prefix}{\n`
        + `${prefix1}name: ${hero.name}\n`
        + `${prefix1}id: ${hero.id}\n`
        + `${prefix1}entityId: ${hero.entityId}\n`
        + `${prefix1}hp: ${hero.hp}\n`
        + `${prefix1}maxHp: ${hero.maxHp}\n`
        + `${prefix1}element: ${hero.element}\n`
        + `${prefix1}energy: ${hero.energy}\n`
        + `${prefix1}maxEnergy: ${hero.maxEnergy}\n`
        + `${prefix1}hidx: ${hero.hidx}\n`
        + `${prefix1}isFront: ${hero.isFront}\n`
        + `${prefix1}attachElement: ${hero.attachElement}\n`
        + `${prefix1}weaponType: ${hero.weaponType}\n`
        + `${prefix1}tags: ${hero.tags}\n`
        + `${prefix1}weaponSlot: ${cardToString(hero.weaponSlot, prefixSpace + 1, false)}`
        + `${prefix1}relicSlot: ${cardToString(hero.relicSlot, prefixSpace + 1, false)}`
        + `${prefix1}talentSlot: ${cardToString(hero.talentSlot, prefixSpace + 1, false)}`
        + `${prefix1}hexenzirkelSlot: ${cardToString(hero.hexenzirkelSlot, prefixSpace + 1, false)}`
        + `${prefix1}vehicleSlot: ${cardToString(hero.vehicleSlot?.[0], prefixSpace + 1, false)}`
        + `${prefix1}vehicleSkill: ${skillToString(hero.vehicleSlot?.[1], prefixSpace + 1)}`
        + `${prefix1}heroStatus: [\n`
        + `${hero.heroStatus.map(s => statusToString(s, prefixSpace + 2)).join('') || prefix1 + '  \n'}`
        + `${prefix1}]\n`
        + `${prefix1}skills: [\n`
        + `${hero.skills.map(s => skillToString(s, prefixSpace + 2)).join('') || prefix1 + '  \n'}`
        + `${prefix1}]\n`
        + `${prefix}}\n`;
}

export const cardToString = (card: Card | null | undefined, prefixSpace: number = 1, wrap: boolean = true) => {
    const prefix = '  '.repeat(prefixSpace);
    const prefix1 = '  '.repeat(prefixSpace + 1);
    if (!card) return 'null\n';
    return `${wrap ? prefix : ''}{\n`
        + `${prefix1}name: ${card.name}\n`
        + `${prefix1}id: ${card.id}\n`
        + `${prefix1}entityId: ${card.entityId}\n`
        + `${prefix1}cost: ${card.cost}\n`
        + `${prefix1}costType: ${card.costType}\n`
        + `${prefix1}costChange: ${card.costChange}\n`
        + `${prefix1}type: ${card.type}\n`
        + `${prefix1}subType: ${card.subType}\n`
        + `${prefix1}tag: ${card.tag}\n`
        + `${prefix1}userType: ${card.userType}\n`
        + `${prefix1}useCnt: ${card.useCnt}\n`
        + `${prefix1}perCnt: ${card.perCnt}\n`
        + `${prefix1}energy: ${card.energy}\n`
        + `${prefix1}anydice: ${card.anydice}\n`
        + `${prefix}}\n`;
}

export const skillToString = (skill?: Skill, prefixSpace: number = 1) => {
    const prefix = '  '.repeat(prefixSpace);
    const prefix1 = '  '.repeat(prefixSpace + 1);
    if (!skill) return `${prefix}null\n`;
    return `${prefix}{\n`
        + `${prefix1}name: ${skill.name}\n`
        + `${prefix1}id: ${skill.id}\n`
        + `${prefix1}type: ${SKILL_TYPE_NAME[skill.type]}\n`
        + `${prefix1}damage: ${skill.damage}\n`
        + `${prefix1}dmgElement: ${skill.dmgElement}\n`
        + `${prefix1}cost: [${skill.cost.map(c => `${c.type}:${c.cnt}`)}]\n`
        + `${prefix1}attachElement: ${skill.attachElement}\n`
        + `${prefix1}isForbidden: ${skill.isForbidden}\n`
        + `${prefix1}dmgChange: ${skill.dmgChange}\n`
        + `${prefix1}costChange: ${JSON.stringify(skill.costChange)}\n`
        + `${prefix1}useCntPerRound: ${skill.useCntPerRound}\n`
        + `${prefix1}perCnt: ${skill.perCnt}\n`
        + `${prefix1}useCnt: ${skill.useCnt}\n`
        + `${prefix1}variables: [${JSON.stringify(skill.variables)}]\n`
        + `${prefix}}\n`;
}

export const getEntityHandleEvent = <T extends InputHandle<Partial<EntityHandleEvent>>, U extends Entity>
    (pidx: number, players: Player[], event: T, entity: U):
    Omit<EntityBuilderHandleEvent, 'cmds' | 'random' | 'getCardIds'> => {
    const player = players[pidx];
    const opponent = players[pidx ^ 1];
    const { hidx = player.hidx ?? 0, minusDiceCard = 0, hcard = null, skill, dmgedHidx = opponent.hidx ?? 0,
        isMinusDiceCard = !!hcard && hcard.rawDiceCost > minusDiceCard, heros = player.heros, isMinusDiceTalent = true,
        getdmg = player.heros.map(() => -1), dmg = player.heros.map(() => -1),
    } = event;
    const hero = player.heros[hidx];
    return {
        pidx,
        heros: player.heros,
        hidx,
        hero,
        combatStatus: player.combatStatus,
        pile: player.pile,
        hcards: player.handCards,
        get hcardsCnt() { return player.handCards.length },
        summons: player.summons,
        supports: player.supports,
        phase: player.phase,
        playerInfo: player.playerInfo,
        dices: player.dice,
        dicesCnt: player.dice.length,
        heal: player.heros.map(() => -1),
        eheros: opponent.heros,
        ehidx: opponent.hidx,
        eCombatStatus: opponent.combatStatus,
        epile: opponent.pile,
        esummons: opponent.summons,
        esupports: opponent.supports,
        ehcards: opponent.handCards,
        get ehcardsCnt() { return opponent.handCards.length },
        ephase: opponent.phase,
        eplayerInfo: opponent.playerInfo,
        trigger: '' as Trigger,
        switchHeroDiceCnt: 0,
        isQuickAction: false,
        hcard,
        isChargedAtk: player.isChargedAtk,
        isFallAtk: player.isFallAtk,
        round: 1,
        restDmg: -1,
        isSummon: -1,
        isMinusDiceCard,
        minusDiceCard,
        isMinusDiceSkill: !!skill?.costChange[2].includes(entity.entityId ?? entity.id ?? -1),
        isMinusDiceTalent: isMinusDiceCard && !!hcard && hcard.hasSubtype(CARD_SUBTYPE.Talent) && hcard.userType == heros[hidx].id && isMinusDiceTalent,
        isMinusDiceWeapon: isMinusDiceCard && !!hcard && hcard.hasSubtype(CARD_SUBTYPE.Weapon),
        isMinusDiceRelic: isMinusDiceCard && !!hcard && hcard.hasSubtype(CARD_SUBTYPE.Relic),
        isMinusDiceVehicle: isMinusDiceCard && !!hcard && hcard.hasSubtype(CARD_SUBTYPE.Vehicle),
        minusDiceSkill: skill?.costChange[3] ?? [], // 技能当前被x减费后留存的骰子数
        dmgedHidx,
        eDmgedHero: opponent.heros[dmgedHidx] ?? NULL_HERO(),
        dmg,
        get allDmg() { return dmg.reduce((a, c) => a + Math.max(0, c), 0) },
        getdmg,
        get allGetdmg() { return getdmg.reduce((a, c) => a + Math.max(0, c), 0) },
        hasDmg: false,
        selectHeros: [],
        selectSummon: -1,
        selectSupport: -1,
        source: -1,
        sourceHidx: -1,
        talent: heros.get(entity.id)?.talentSlot ?? hero?.talentSlot,
        isSelfRound: false,
        isSwirlExec: false,
        atkHidx: player.hidx,
        isFirst: false,
        adventureCnt: player.supports.get(CARD_SUBTYPE.Adventure)?.useCnt ?? 0,
    }
}
