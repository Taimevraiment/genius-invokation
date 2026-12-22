import { Card, Trigger } from '../../typing';
import {
    CARD_SUBTYPE, CARD_TAG, CARD_TYPE, CMD_MODE, DAMAGE_TYPE, DICE_COST_TYPE, ELEMENT_CODE, ELEMENT_TYPE, ElementType, HERO_LOCAL, HERO_TAG,
    HeroTag, PHASE, PURE_ELEMENT_TYPE, PureElementType, SKILL_TYPE, STATUS_TYPE,
    SWIRL_ELEMENT_TYPE,
    SwirlElementType, VERSION, Version
} from '../constant/enum.js';
import { MAX_SUMMON_COUNT, MAX_SUPPORT_COUNT } from '../constant/gameOption.js';
import { NULL_CARD } from '../constant/init.js';
import { ELEMENT_NAME, PURE_ELEMENT_NAME } from '../constant/UIconst.js';
import { getDerivantParentId, getHidById, getTalentIdByHid, getVehicleIdByCid, hasObjById } from '../utils/gameUtil.js';
import { isCdt, objToArr } from '../utils/utils.js';
import { card } from './builder/cardBuilder.js';

const normalWeapon = (shareId: number) => {
    return card(shareId).weapon().costSame(2)
        .description('【角色造成的伤害+1】。')
        .handle(() => ({ addDmg: 1 }));
}

const sacrificialWeapon = (shareId: number) => {
    return card(shareId).weapon().costSame(3).perCnt(1)
        .description('【角色造成的伤害+1】。；【角色使用「元素战技」后：】生成1个此角色类型的元素骰（每回合1次）。')
        .handle((card, event) => {
            const { execmds, hero } = event;
            if (card.perCnt > 0) execmds.getDice(1, { element: hero.element })
            return {
                addDmg: 1,
                triggers: isCdt(card.perCnt > 0, 'after-skilltype2'),
                exec: () => card.minusPerCnt(),
            }
        });
}

const skywardWeapon = (shareId: number) => {
    return card(shareId).weapon().costSame(3).perCnt(1)
        .description('【角色造成的伤害+1】。；【每回合1次：】角色使用「普通攻击」造成的伤害额外+1。')
        .handle(card => ({
            addDmg: 1,
            addDmgCdt: card.perCnt,
            triggers: isCdt(card.perCnt > 0, 'skilltype1'),
            exec: () => card.minusPerCnt(),
        }));
}

const senlin1Weapon = (shareId: number, name: string, stsId: number) => {
    return card(shareId).name(name).weapon().costSame(3)
        .description('【角色造成的伤害+1】。；【入场时：】所附属角色在本回合中，下次对角色打出「天赋」或使用「元素战技」时少花费2个元素骰。')
        .handle(() => ({ addDmg: 1, status: [[stsId, name]] }));
}

const senlin2Weapon = (shareId: number, name: string, stsId: number) => {
    return card(shareId).name(name).weapon().costAny(3)
        .description('【角色造成的伤害+1】。；【入场时：】所附属角色在本回合中，下次使用「普通攻击」后：生成2个此角色类型的元素骰。')
        .handle(() => ({ addDmg: 1, status: [[stsId, name]] }));
}

const barrierWeapon = (shareId: number, mark: string) => {
    return card(shareId).weapon().costSame(2).tag(CARD_TAG.Barrier).useCnt(0).perCnt(1).perCnt(2, 'v5.0.0')
        .description(`【所附属角色受到伤害时：】如可能，[舍弃]1张[当前元素骰费用]最高的手牌，以抵消1点伤害，然后累积1点「${mark}」。（每回合1次）；【角色造成伤害时：】如果此牌已有「${mark}」，则消耗所有「${mark}」，使此伤害+1，并且每消耗1点「${mark}」就抓1张牌。`)
        .description(`【所附属角色受到伤害时：】如可能，[舍弃]1张手牌，以抵消1点伤害，然后累积1点「${mark}」。（每回合1次）；【角色造成伤害时：】如果此牌已有「${mark}」，则消耗所有「${mark}」，使此伤害+1，并且每消耗1点「${mark}」就抓1张牌。`, 'v5')
        .description(`【所附属角色受到伤害时：】如可能，[舍弃]原本元素骰费用最高的1张手牌，以抵消1点伤害，然后累积1点「${mark}」。（每回合最多触发2次）；【角色使用技能时：】如果此牌已有「${mark}」，则消耗所有「${mark}」，使此技能伤害+1，并且每消耗1点「${mark}」就抓1张牌。`, 'v5.0.0')
        .handle((card, event, ver) => {
            const { hcardsCnt, restDmg, skill, execmds } = event;
            if (restDmg > -1) {
                if (card.perCnt <= 0 || hcardsCnt == 0 || restDmg == 0) return;
                execmds.discard({ mode: ver.isOffline ? CMD_MODE.Random : CMD_MODE.HighHandCard });
                return {
                    restDmg: restDmg - 1,
                    notPreview: ver.gte('v6.1.0'),
                    exec: () => {
                        card.addUseCnt();
                        card.minusPerCnt();
                    }
                }
            }
            if (card.useCnt == 0 || !skill?.isHeroSkill) return;
            execmds.getCard(card.useCnt)
            return { triggers: 'dmg', addDmgCdt: 1, exec: () => card.setUseCnt() }
        });
}

const maxHpWeapon = (shareId: number) => {
    return card(shareId).weapon().costSame(2).perCnt(1).perCnt(0, 'v7.1.0')
        .description('【所附属角色生命值至少为11时：】造成的伤害+2。（每回合1次）；【入场时：】所附属角色获得1点最大生命值。')
        .description('【所附属角色生命值至少为11时：】造成的伤害+2。；【入场时：】所附属角色获得1点最大生命值。', 'v7.1.0')
        .handle((card, event, ver) => {
            const { hero, skill, cmds } = event;
            cmds.addMaxHp(1, hero.hidx);
            if (!skill?.isHeroSkill || hero.hp < 11) return;
            if (ver.gte('v7.1.0') && card.perCnt <= 0) return;
            return { triggers: 'dmg', addDmgCdt: 2, exec: () => ver.gte('v7.1.0') && card.minusPerCnt() }
        });
}

const energyWeapon = (shareId: number, mark: string) => {
    return card(shareId).weapon().costAny(2).useCnt(0)
        .description(`角色使用「元素爆发」造成的伤害+2。；【我方引发元素反应时：】累计1层【${mark}】，当【${mark}】不低于2层时，消耗2层【${mark}】使所附属角色获得1点[充能]。`)
        .handle((card, event) => ({
            triggers: ['elReaction', 'other-elReaction'],
            addDmgType3: 2,
            isAddTask: true,
            exec: () => {
                const { execmds, hero } = event;
                if (card.addUseCnt() < 2) return;
                card.minusUseCnt(2);
                execmds.getEnergy(1, { hidxs: hero.hidx });
            }
        }));
}

const normalElRelic = (shareId: number, element: PureElementType) => {
    return card(shareId).offline('v2').relic().costAny(2).costSame(2, 'v4.0.0').perCnt(1)
        .description(`【对角色打出「天赋」或角色使用技能时：】少花费1个[${ELEMENT_NAME[element]}骰]。（每回合1次）`)
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            const { isMinusDiceTalent, isMinusDiceSkill, hcard } = event;
            const isMinusDiceCard = isMinusDiceTalent && hcard && (hcard.costType == element || hcard.anydice > 0);
            const triggers: Trigger[] = [];
            if (isMinusDiceCard) triggers.push('card');
            if (isMinusDiceSkill) triggers.push('skill');
            return {
                minusDiceSkill: isCdt(card.perCnt > 0, { skill: [1, 0, 0], elDice: element }),
                minusDiceCard: isCdt(isMinusDiceCard, 1),
                minusDiceCardEl: element,
                triggers,
                exec: () => card.minusPerCnt(),
            }
        });
}

const advancedElRelic = (shareId: number, element: PureElementType) => {
    return card(shareId).offline('v1').relic().costSame(2).costAny(3, 'v4.0.0').perCnt(1)
        .description(`【对角色打出「天赋」或角色使用技能时：】少花费1个[${ELEMENT_NAME[element]}骰]。（每回合1次）；【投掷阶段：】2个元素骰初始总是投出[${ELEMENT_NAME[element]}骰]。`)
        .handle((card, event) => {
            const { trigger, isMinusDiceTalent, isMinusDiceSkill, hcard } = event;
            const isMinusDiceCard = isMinusDiceTalent && card.perCnt > 0 && hcard && (hcard.costType == element || hcard.anydice > 0);
            const triggers: Trigger[] = ['phase-dice'];
            if (isMinusDiceCard) triggers.push('card');
            if (isMinusDiceSkill) triggers.push('skill');
            return {
                minusDiceSkill: isCdt(card.perCnt > 0, { skill: [1, 0, 0], elDice: element }),
                minusDiceCard: isCdt(isMinusDiceCard, 1),
                minusDiceCardEl: element,
                triggers,
                element,
                cnt: 2,
                exec: () => trigger != 'phase-dice' && card.minusPerCnt(),
            }
        });
}

const elCard = (shareId: number, element: PureElementType) => {
    const elName = PURE_ELEMENT_NAME[element];
    return card(shareId).name('元素共鸣：交织之' + elName[0]).offline('v1')
        .resonance().costSame(0)
        .description(`生成1个[${elName}骰]。`)
        .handle((_, { cmds }) => cmds.getDice(1, { element }));
}

const magicCount = (cnt: number, shareId?: number) => {
    return card(shareId).name(`幻戏${cnt > 0 ? `倒计时：${cnt}` : '开始！'}`).event().costSame(cnt)
        .description(`将我方所有元素骰转换为[万能元素骰]，抓4张牌。${cnt > 0 ? '；此牌在手牌或牌库中被[舍弃]后：将1张元素骰费用比此卡少1个的「幻戏倒计时」放置到你的牌库顶。' : ''}`)
        .handle((_, event) => {
            const { cmds, execmds } = event;
            cmds.changeDice().getCard(4);
            execmds.addCard(1, 332036 - cnt, { scope: 1 });
            return { triggers: isCdt(cnt > 0, 'discard') }
        });
}

const hero1511card = (el: SwirlElementType) => {
    return card().name(`焕光追影弹·${ELEMENT_NAME[el][0]}`).event().cost(3, el)
        .description(`【打出或从手牌中[舍弃]此牌时：】优先对敌方出战角色造成1点[${ELEMENT_NAME[el]}伤害]，然后将一张【crd115113】随机放进牌库。`)
        .description(`【打出或[舍弃]此牌时：】优先对敌方出战角色造成1点[${ELEMENT_NAME[el]}伤害]，然后将一张【crd115113】随机放进牌库。`, 'v6.1.0')
        .src('#')
        .handle((_, event, ver) => {
            const { cmds, source: isFromPile } = event;
            cmds.attack(1, el, { isPriority: true }).addCard(1, 115113);
            const triggers: Trigger[] = [];
            if (ver.lt('v6.1.0') || isFromPile == 0) triggers.push('discard');
            return { triggers, notPreview: true }
        });
}

const hero1516card = (el: SwirlElementType) => {
    return card().name(`呼噜噜秘藏瓶·${ELEMENT_NAME[el][0]}`).event(true).costSame(4)
        .description(`[战斗行动]：对敌方出战角色造成2点[${ELEMENT_NAME[el]}伤害]，然后再造成1点[${ELEMENT_NAME[el]}伤害]。`)
        .handle((_, { cmds }) => cmds.attack(2, el).attack(1, el, { isOrder: true, isPriority: true }));
}

const elTransfiguration = (shareId: number, el1: PureElementType, el2: PureElementType, elReaction: string | [string, string?], code: number) => {
    const elCode1 = ELEMENT_CODE[el1];
    const elName1 = ELEMENT_NAME[el1];
    const elCode2 = ELEMENT_CODE[el2];
    const elName2 = ELEMENT_NAME[el2];
    if (typeof elReaction == 'string') elReaction = [elReaction, elReaction];
    const condition = elReaction.length == 2 ?
        `我方触发‹${elCode1}›‹${elCode2}›${elReaction[1]}反应后` :
        `我方选择行动前，如果存在敌方角色同时附着‹${elCode1}${elName1}›与‹${elCode2}${elName2}›`;
    const codeStr = code.toString().padStart(2, '0');
    return card(shareId).name(`元素幻变：${elReaction[0]}祝佑`).blessing().costSame(2)
        .description(`〔*[card][元素幻变]：‹${elCode1}${elName1}›‹${elCode2}${elName2}›〕；【投掷阶段：】总是骰出两个[${elName1}骰]和两个[${elName2}骰]。；【${condition}：】弃置此牌并从【crd303${codeStr}1】和【crd303${codeStr}2】中[挑选]一项加入手牌。`)
        .handle((card, event) => {
            const { heros, execmds, trigger } = event;
            if (!heros.hasOnlyElements(el1, el2)) return;
            const triggers: Trigger[] = ['phase-start'];
            const isHandcard = trigger == 'phase-start' && card.entityId != -1;
            if (isHandcard) execmds.discard({ card, mode: CMD_MODE.IsPublic, notTrigger: true });
            else {
                if (trigger == 'phase-start') execmds.getCard(1, { card, mode: CMD_MODE.IsPublic, isFromPile: true });
                triggers.push('getcard');
            }
            if (isHandcard || trigger == 'getcard') {
                execmds.discard({ card, notTrigger: true, mode: CMD_MODE.IsPublic })
                    .getSupport(card.id)
                    .changeDice({ cnt: 2, element: el1 })
                    .changeDice({ cnt: 2, element: el2 });
            }
            return { triggers }
        });
}

// 31xxxx：装备
//   311xxx：武器
//     3111xx：法器
//     3112xx：弓
//     3113xx：双手剑
//     3114xx：长柄武器
//     3115xx：单手剑
//   312xxx：圣遗物
//   313xxx：特技
// 32xxxx：支援
//   321xxx：场地
//   322xxx：伙伴
//   323xxx：道具
// 33xxxx：事件
//   330xxx：秘传
//   331xxx：共鸣
//     3310xx：元素幻变
//     331[1-7]xx：元素共鸣
//     3318xx：地区共鸣
//   332xxx：事件
//   333xxx：料理
// 2xxxx1：天赋

const allCards: Record<number, () => ReturnType<typeof card>> = {

    311101: () => normalWeapon(121).name('魔导绪论').offline('v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75720734/1abc432f853c6fa24624a92646c62237_7336928583967273301.png'),

    311102: () => sacrificialWeapon(122).name('祭礼残章').offline('v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75720734/35a99ec73d99ed979a915e9a10a33a1e_5761287146349681281.png'),

    311103: () => skywardWeapon(123).name('天空之卷').offline('v2')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75720734/347336161ab1d81f0b5bf1508a392f64_4021839086739887808.png'),

    311104: () => card(124).name('千夜浮梦').since('v3.7.0').offline('v4').weapon().costSame(3).perCnt(2)
        .description('【角色造成的伤害+1】。；【我方角色引发元素反应时：】造成的伤害+1。（每回合最多触发2次）')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/a56d5cf80b505c42a3643534d3dc2821_8758750260465224130.png')
        .handle((card, event) => {
            if (!event.skill?.isHeroSkill || card.perCnt <= 0) return { addDmg: 1 }
            return { addDmg: 1, addDmgCdt: 1, triggers: ['elReaction', 'other-elReaction'], exec: () => card.minusPerCnt() }
        }),

    311105: () => card(125).name('盈满之实').since('v3.8.0').offline('v3').weapon().costAny(3)
        .description('【角色造成的伤害+1】。；【入场时：】抓2张牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/07/14/183046623/f396d3f86aecfc992feb76ed44485171_1252924063800768441.png')
        .handle((_, { cmds }) => (cmds.getCard(2), { addDmg: 1 })),

    311106: () => card(299).name('四风原典').since('v4.3.0').offline('v2').weapon().costSame(2).costSame(3, 'v6.6.0', 'v2').useCnt(0)
        .description('【此牌每有1点「伤害加成」，角色造成的伤害+1】。；【结束阶段：】此牌累积1点「伤害加成」。（最多累积到2点）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/20/258999284/c2774faa0cd618dddb0b7a641eede205_6906642161037931045.png')
        .handle(card => ({
            addDmg: card.useCnt,
            triggers: isCdt(card.useCnt < 2, 'phase-end'),
            isAddTask: true,
            exec: () => card.addUseCnt(),
        })),

    311107: () => card(300).name('图莱杜拉的回忆').since('v4.3.0').offline('v4').weapon().costSame(3).perCnt(2)
        .description('【角色造成的伤害+1】。；【角色进行[重击]时：】少花费1个[无色元素骰]。（每回合最多触发2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/20/258999284/8f3cd8f38e2c411713f9b5e6dc826653_5506358063099958204.png')
        .handle((card, event) => {
            const { isChargedAtk, isMinusDiceSkill } = event;
            const isMinus = card.perCnt > 0 && isChargedAtk;
            return {
                addDmg: 1,
                triggers: isCdt(isMinus && isMinusDiceSkill, 'skilltype1'),
                minusDiceSkill: isCdt(isMinus, { skilltype1: [0, 1, 0] }),
                exec: () => card.minusPerCnt(),
            }
        }),

    311108: () => card(342).name('万世流涌大典').since('v4.5.0').offline('v5').weapon().costSame(3).perCnt(1).useCnt(0).isResetUseCnt()
        .description('【角色造成的伤害+1】。；【角色受到伤害或治疗后：】如果本回合已受到伤害或治疗累积2次，则角色本回合中下次造成的伤害+2。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/9a6794d76b3ea150a101e354f9f5a162_9095966637954555968.png')
        .handle((card, event) => ({
            addDmg: 1,
            triggers: isCdt(card.perCnt > 0, ['getdmg', 'heal']),
            isAddTask: true,
            exec: () => {
                const { hero, execmds } = event;
                if (card.useCnt < 2) card.addUseCnt();
                if (card.useCnt >= 2) {
                    execmds.getStatus(301108, { hidxs: hero.hidx });
                    card.minusPerCnt();
                }
            }
        })),

    311109: () => card(381).name('金流监督').since('v4.7.0').offline('v5').weapon().costSame(2).perCnt(2)
        .description('【角色受到伤害或治疗后：】使角色本回合中下一次「普通攻击」少花费1个[无色元素骰]，且造成的伤害+1。（每回合至多2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/83ab325be102a71a7df848546e7eacbb_2193569914822395358.png')
        .handle((card, event) => {
            const { hero, execmds } = event;
            if (hero.heroStatus.has(301111) || card.perCnt <= 0) return;
            execmds.getStatus(301111, { hidxs: hero.hidx });
            return { triggers: ['getdmg', 'heal'], exec: () => card.minusPerCnt() }
        }),

    311110: () => card(438).name('纯水流华').since('v5.2.0').weapon().costSame(1).perCnt(1)
        .description('【入场时和回合结束时：】角色附属1层【sts122】。；【我方行动前：】所附属角色如果未附属【sts122】，则生成1个随机基础元素骰，并且角色下次造成的伤害+1。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/11/17/258999284/6875a5c89d6dd60c91e5b79ab433a0b3_8573604898930608503.png')
        .handle((card, event) => {
            const { hero, trigger, execmds, cmds } = event;
            cmds.getStatus(122, { hidxs: hero.hidx });
            const triggers: Trigger[] = ['phase-end'];
            if (trigger == 'phase-end') execmds.getStatus(122, { hidxs: hero.hidx });
            else if (trigger == 'action-start' && card.perCnt > 0 && !hero.heroStatus.has(122)) {
                triggers.push(trigger);
                execmds.getDice(1, { mode: CMD_MODE.Random }).getStatus(301112, { hidxs: hero.hidx });
            }
            return { triggers, exec: () => trigger == 'action-start' && card.minusPerCnt() }
        }),

    311111: () => maxHpWeapon(527).name('不灭月华').since('v6.1.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/10/19/258999284/b1d91536731f3986eff3aab55bcd2e36_7557845508902426698.png'),

    311112: () => card(550).name('祭星者之望').since('v6.3.0').weapon().costSame(1).perCnt(1)
        .description('【我方每回合首次打出名称不属于初始牌组的牌时：】该卡牌少花费1个元素骰，所附属角色下次造成的伤害+1。（可叠加，最多叠加到2）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/01/08/258999284/7701448c0d01e03a627bf446cf90db2e_2504575026789785900.png')
        .handle((card, event) => {
            const { hcard, playerInfo: { initCardIds }, isMinusDiceCard } = event;
            if (card.perCnt <= 0 || initCardIds.includes(hcard?.id ?? 0) || !isMinusDiceCard) return;
            return { minusDiceCard: 1, triggers: 'card', status: 301113, exec: () => card.minusPerCnt() }
        }),

    311201: () => normalWeapon(126).name('鸦羽弓').offline('v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75720734/e20881692f9c3dcb128e3768347af4c0_5029781426547880539.png'),

    311202: () => sacrificialWeapon(127).name('祭礼弓').offline('v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75720734/4adb0666f4e171943739e4baa0863b48_5457536750893996771.png'),

    311203: () => skywardWeapon(128).name('天空之翼').offline('v3')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75720734/b50f747817c941c6ea72a56b4501a99c_2147958904876284896.png'),

    311204: () => card(129).name('阿莫斯之弓').since('v3.7.0').offline('v1').weapon().costSame(3).perCnt(1)
        .description('【角色造成的伤害+1】。；【角色使用原本元素骰费用+充能费用至少为5的技能时，】伤害额外+2。（每回合1次）')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/d974aa6b36205d2c4ee83900f6383f40_5244142374562514025.png')
        .handle((card, event) => {
            const { skill } = event;
            const isAddDmg = card.perCnt > 0 && skill && skill.isHeroSkill &&
                skill.damage > 0 && skill.cost.reduce((a, c) => a + c.cnt, 0) >= 5;
            return {
                addDmg: 1,
                addDmgCdt: 2,
                triggers: isCdt(isAddDmg, 'skill'),
                exec: () => card.minusPerCnt(),
            }
        }),

    311205: () => card(130).name('终末嗟叹之诗').since('v3.7.0').offline('v2').weapon().costSame(3)
        .description('【角色造成的伤害+1】。；【角色使用「元素爆发」后：】生成【sts301102】。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/fc5f899e61c9236a1319ea0f3c8b7a64_3821389462721294816.png')
        .handle((_, { hidx, execmds }) => (execmds.getStatus(301102, { hidxs: hidx }), { addDmg: 1, triggers: 'skilltype3' })),

    311206: () => senlin1Weapon(131, '王下近侍', 301103).since('v4.0.0').offline('v2')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/08/12/203927054/c667e01fa50b448958eff1d077a7ce1b_1806864451648421284.png'),

    311207: () => card(382).name('竭泽').since('v4.7.0').offline('v5').weapon().costSame(2).perCnt(2).useCnt(0)
        .description('【我方打出名称不存在于初始牌组中的行动牌后：】此牌累积1点「渔猎」。（最多累积2点，每回合最多累积2点）；【角色使用技能时：】如果此牌已有「渔猎」，则消耗所有「渔猎」，使此技能伤害+1，并且每消耗1点「渔猎」就抓1张牌。')
        .description('【我方打出支援牌后：】此牌累积1点「渔猎」。（最多累积2点，每回合最多累积2点）；【角色使用技能时：】如果此牌已有「渔猎」，则消耗所有「渔猎」，使此技能伤害+1，并且每消耗1点「渔猎」就抓1张牌。', 'v5')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/ea03edad3c81f49bddc24a5689f278d2_6229118249248157024.png')
        .handle((card, event, ver) => {
            const { playerInfo: { initCardIds }, hcard, trigger, execmds } = event;
            const triggers: Trigger[] = [];
            if (card.useCnt > 0) triggers.push('skill');
            const isCard = hcard && (ver.isOffline ? hcard.type == CARD_TYPE.Support : !initCardIds.includes(hcard.id));
            if (isCard && card.useCnt < 2 && card.perCnt > 0) triggers.push('card');
            if (trigger == 'skill' && card.useCnt > 0) execmds.getCard(card.useCnt);
            return {
                triggers,
                addDmg: isCdt(card.useCnt > 0, 1),
                exec: () => {
                    if (trigger == 'card') {
                        card.addUseCnt();
                        card.minusPerCnt();
                    } else if (trigger == 'skill') {
                        card.setUseCnt();
                    }
                }
            }
        }),

    311208: () => maxHpWeapon(520).name('若水').since('v6.0.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/09/08/258999284/8bc85fdc9df49d66ad2145eb848cae67_2048284066171113800.png'),

    311209: () => energyWeapon(576, '矫捷无影').name('罗网勾针').since('v6.5.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/6420383d39397b2fb30e95afc2b882bc_2817574587956241825.png'),

    311301: () => normalWeapon(132).name('白铁大剑').offline('v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75720734/d8916ae5aaa5296a25c1f54713e2fd85_802175621117502141.png'),

    311302: () => sacrificialWeapon(133).name('祭礼大剑').offline('v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75720734/35a410a0aad34824fdcf8ae986893d30_2999739715093754473.png'),

    311303: () => card(134).name('狼的末路').offline('v1').weapon().costSame(3)
        .description('【角色造成的伤害+1】。；攻击剩余生命值不多于6的目标时，伤害额外+2。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75720734/3ec60d32f7ce9f816a6dd784b8800e93_4564486285810218753.png')
        .handle((_, event) => ({ triggers: 'skill', addDmg: 1, addDmgCdt: isCdt(event.eDmgedHero.hp <= 6, 2) })),

    311304: () => skywardWeapon(135).name('天空之傲').offline('v3')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/7ce2f924ae1b0922ea14eef9fbd3f2bb_951683174491798888.png'),

    311305: () => card(136).name('钟剑').since('v3.7.0').offline('v2').weapon().costSame(3).perCnt(1)
        .description('【角色造成的伤害+1】。；【角色使用技能后：】为我方出战角色提供1点[护盾]。（每回合1次，可叠加到2点）')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/e8bf7a38608cc3811f32f396ccea01d4_493091124030114777.png')
        .handle((card, event) => {
            const { combatStatus, execmds } = event;
            const shieldCnt = combatStatus.getUseCnt(121013);
            const isTriggered = card.perCnt > 0 && shieldCnt < 2;
            execmds.getStatus(121013);
            return {
                addDmg: 1,
                triggers: isCdt(isTriggered, 'skill'),
                exec: () => card.minusPerCnt(),
            }
        }),

    311306: () => card(301).name('苇海信标').since('v4.3.0').offline('v2').weapon().costSame(3).perCnt(0b11).perCnt(2, 'v2')
        .description('【角色造成的伤害+1】。；【角色使用「元素战技」后：】本回合内，角色下次造成的伤害额外+1。（每回合1次）；【角色受到伤害后：】本回合内，角色下次造成的伤害额外+1。（每回合1次）')
        .description('【角色造成的伤害+1】。；【角色使用「元素战技」或受到伤害后：】本回合内，角色下次造成的伤害额外+1。（每回合最多触发2次）', 'v2')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/18/258999284/4148c247b2685dfcb305cc9b6c5e8cff_6450004800527281410.png')
        .handle((card, event, ver) => {
            const { hero, trigger, execmds } = event;
            const isTriggered1 = trigger == 'skilltype2' && (ver.isOffline ? card.perCnt > 0 : (card.perCnt >> 0 & 1) == 1);
            const isTriggered2 = trigger == 'getdmg' && (ver.isOffline ? card.perCnt > 0 : (card.perCnt >> 1 & 1) == 1);
            if (isTriggered1 || isTriggered2) execmds.getStatus(301105 + +isTriggered2, { hidxs: hero.hidx });
            return {
                addDmg: 1,
                triggers: ['skilltype2', 'getdmg'],
                exec: () => {
                    if (ver.isOffline && (isTriggered1 || isTriggered2)) return card.minusPerCnt();
                    if (isTriggered1) card.setPerCnt(card.perCnt & ~(1 << 0));
                    if (isTriggered2) card.setPerCnt(card.perCnt & ~(1 << 1));
                }
            }
        }),

    311307: () => senlin2Weapon(383, '森林王器', 301109).since('v4.7.0').offline('v4')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/9d317a3a81e47ab989c633ff609b5861_5509350951295616421.png'),

    311308: () => card(401).name('「究极霸王超级魔剑」').since('v4.8.0').weapon().costSame(2)
        .description('此牌会记录本局游戏中你打出过的名称不存在于初始牌组中的行动牌数量，称为「声援」。〔[card]（当前为{unt}点）〕如果此牌的「声援」至少为2/4/9，则角色造成的伤害+1/2/3。')
        .description('此牌会记录本局游戏中你打出过的名称不存在于初始牌组中的行动牌数量，称为「声援」。〔[card]（当前为{unt}点）〕如果此牌的「声援」至少为2/4/8，则角色造成的伤害+1/2/3。', 'v6.3.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/21e68f35af52025a6088ca7aec78ef8f_7867921157902864538.png')
        .handle((card, event, ver) => {
            const { playerInfo: { usedCardIds, initCardIds }, hcard, trigger } = event;
            if (trigger == 'hcard-calc') {
                card.setUseCnt(usedCardIds.filter(c => !initCardIds.includes(c)).length);
                return;
            }
            let addDmg = Math.min(3, Math.floor(Math.log2(card.useCnt)));
            if (ver.gte('v6.3.0') && card.useCnt == 8) addDmg = 2;
            return {
                triggers: isCdt(!initCardIds.includes(hcard?.id ?? 0), 'card'),
                addDmg,
                exec: () => card.addUseCnt(),
            }
        }),

    311309: () => barrierWeapon(426, '坚忍标记').name('便携动力锯').since('v5.1.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/04/258999284/12bb81a54a568778a58e8ba5094501c8_8843117623857806924.png'),

    311310: () => energyWeapon(551, '盛放的思绪').name('拾慧铸熔').since('v6.3.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/01/08/258999284/dc2f8218a79c244a0b7e5612ff96fc76_2733081123646982331.png'),

    311401: () => normalWeapon(137).name('白缨枪').offline('v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75720734/2618b55f8449904277794039473df17c_5042678227170067991.png'),

    311402: () => card(138).name('千岩长枪').offline('v2').weapon().costSame(3)
        .description('【角色造成的伤害+1】。；【入场时：】队伍中每有1名「璃月」角色，此牌就为附属的角色提供1点[护盾]。（最多3点）')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75720734/7b6b74c3444f624f117f8e05344d27ec_6292708375904670698.png')
        .handle((_, event, ver) => {
            const liyueCnt = Math.min(3, event.heros.filter(h =>
                h.tags.includes(HERO_LOCAL.Liyue) &&
                (ver.gte('v3.7.0') || ver.isOffline || h.hp > 0)).length);
            return { addDmg: 1, status: [[301101, liyueCnt]] }
        }),

    311403: () => skywardWeapon(139).name('天空之脊')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75720734/788811f1c1ce03f56a89ecde4cbe52a7_2992557107190163621.png'),

    311404: () => card(140).name('贯虹之槊').since('v3.7.0').offline('v2').weapon().costSame(3).perCnt(1)
        .description('【角色造成的伤害+1】。；角色如果在[护盾]角色状态或[护盾]出战状态的保护下，则造成的伤害额外+1。；【角色使用「元素战技」后：】如果我方存在提供[护盾]的出战状态，则为一个此类出战状态补充1点[护盾]。（每回合1次）')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/0a1242b4eeb9c6b6e731466fb182cb60_6226689090161933551.png')
        .handle((card, event) => {
            const { hero, combatStatus, trigger } = event;
            const isShieldStatus = hero.heroStatus.has(STATUS_TYPE.Shield) || combatStatus.has(STATUS_TYPE.Shield);
            return {
                addDmg: 1,
                addDmgCdt: isCdt(isShieldStatus && trigger == 'skill', 1),
                triggers: ['skill', 'after-skilltype2'],
                isAddTask: trigger == 'after-skilltype2' && card.perCnt > 0,
                exec: () => {
                    const ost = combatStatus.get(STATUS_TYPE.Shield);
                    if (card.perCnt == 0 || trigger != 'after-skilltype2' || !ost) return true;
                    ost.addUseCnt(true);
                    card.minusPerCnt();
                }
            }
        }),

    311405: () => card(141).name('薙草之稻光').since('v3.7.0').offline('v3').weapon().costSame(3).perCnt(1)
        .description('【角色造成的伤害+1】。；【每回合自动触发1次：】如果所附属角色没有[充能]，就使其获得1点[充能]。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/1ed5905877be45aca0e92093e3b5fdbe_7752495456460826672.png')
        .handle((card, event) => {
            const { hero, execmds } = event;
            if (card.perCnt <= 0 || hero.energy != 0) return { addDmg: 1 }
            execmds.getEnergy(1, { hidxs: hero.hidx });
            return {
                addDmg: 1,
                triggers: ['action-after-oppo', 'action-after'],
                exec: () => card.minusPerCnt(),
            }
        }),

    311406: () => senlin1Weapon(142, '贯月矢', 301104).since('v4.1.0').offline('v1')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/09/24/258999284/9d44a608d1ba86c970a0fe897f22121c_7239489409641716764.png'),

    311407: () => card(302).name('和璞鸢').since('v4.3.0').offline('v3').weapon().costSame(3).useCnt(0).isResetUseCnt()
        .description('【角色造成的伤害+1】。；【角色使用技能后：】直到回合结束前，此牌所提供的伤害加成值额外+1。（最多累积到+2）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/15/258999284/972e1ba2e544111bc0069697539b707e_7547101337974467153.png')
        .handle(card => ({
            addDmg: 1 + card.useCnt,
            triggers: isCdt(card.useCnt < 2, 'skill'),
            isAddTask: true,
            exec: () => card.addUseCnt(),
        })),

    311408: () => card(355).name('公义的酬报').since('v4.6.0').weapon().costSame(2).useCnt(0)
        .description('角色使用「元素爆发」造成的伤害+2。；【我方出战角色受到伤害或治疗后：】累积1点「公义之理」。如果此牌已累积4点「公义之理」，则消耗4点「公义之理」，使角色获得1点[充能]。')
        .description('角色使用「元素爆发」造成的伤害+2。；【我方出战角色受到伤害或治疗后：】累积1点「公义之理」。如果此牌已累积3点「公义之理」，则消耗3点「公义之理」，使角色获得1点[充能]。', 'v6.6.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/000bcdedf14ef6af2cfa36a003841098_4382151758785122038.png')
        .handle((card, event, ver) => {
            const { heros, hero, getdmg, heal, execmds } = event;
            const fhidx = heros.getFront().hidx ?? -1;
            const trigger: Trigger[] = [];
            if ((getdmg[fhidx] ?? -1) > 0) trigger.push('all-getdmg');
            if ((heal[fhidx] ?? -1) >= 0) trigger.push('all-heal');
            return {
                triggers: trigger,
                addDmgType3: 2,
                isAddTask: true,
                exec: () => {
                    const cnt = ver.lt('v6.6.0') ? 3 : 4;
                    if (card.addUseCnt() < cnt) return;
                    execmds.getEnergy(1, { hidxs: hero.hidx });
                    card.minusUseCnt(cnt);
                }
            }
        }),

    311409: () => barrierWeapon(402, '团结').name('勘探钻机').since('v4.8.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/ad09f3e1b00c0c246816af88dd5f457b_4905856338602635848.png'),

    311501: () => normalWeapon(143).name('旅行剑').offline('v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75720734/2540a7ead6f2e957a6f25c9899ce428b_3859616323968734996.png'),

    311502: () => sacrificialWeapon(144).name('祭礼剑').offline('v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75720734/5dda866add6d4244a69c0ffdd2b53e51_1375735839691106206.png'),

    311503: () => card(145).name('风鹰剑').offline('v1').weapon().costSame(3).perCnt(2)
        .description('【角色造成的伤害+1】。；【对方使用技能后：】如果所附属角色为「出战角色」，则治疗该角色1点。（每回合至多2次）')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75720734/fcad55ff202d5dc8fa1d782f0b2f3400_3902557354688808483.png')
        .handle((card, event) => ({
            addDmg: 1,
            triggers: 'after-skill-oppo',
            isAddTask: true,
            exec: () => {
                const { hero, execmds } = event;
                if (!hero.isFront || card.perCnt <= 0) return true;
                execmds.heal(1, { hidxs: hero.hidx });
                card.minusPerCnt();
            }
        })),

    311504: () => skywardWeapon(146).name('天空之刃').since('v3.7.0').offline('v2')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/b3a9cd06298bf6dcd9191a88bb754f14_6317636823354305889.png'),

    311505: () => card(147).name('西风剑').since('v3.6.0').offline('v2').weapon().costSame(3).perCnt(1)
        .description('【角色造成的伤害+1】。；【角色使用「元素战技」后：】角色额外获得1点[充能]。（每回合1次）')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/04/11/12109492/e1938c4cf6e50cfcb65d67ef10bc16a3_1486330508550781744.png')
        .handle((card, event) => {
            const { hero, execmds } = event;
            execmds.getEnergy(1);
            return {
                addDmg: 1,
                triggers: isCdt(card.perCnt > 0 && !hero.isFullEnergy, 'after-skilltype2'),
                exec: () => card.minusPerCnt(),
            }
        }),

    311506: () => card(303).name('裁叶萃光').since('v4.3.0').offline('v5').weapon().costSame(3).perCnt(2)
        .description('【角色造成的伤害+1】。；【角色使用「普通攻击」后：】生成1个随机的基础元素骰。（每回合最多触发2次）')
        .description('【角色造成的伤害+1】。；【角色使用「普通攻击」后：】投掷并获得1个元素骰。（每回合最多触发2次）', 'v5')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/12/258999284/4d3935c7b67e051b02f9a525357b2fb0_8903486552471935304.png')
        .handle((card, { execmds }) => (
            execmds.getDice(1, { mode: CMD_MODE.Random }), {
                addDmg: 1,
                triggers: isCdt(card.perCnt > 0, 'skilltype1'),
                exec: () => card.minusPerCnt(),
            }
        )),

    311507: () => senlin2Weapon(327, '原木刀', 301107).since('v4.4.0').offline('v4')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/27/258999284/1f97927392b79a716430461251ff53e2_4196794667556484935.png'),

    311508: () => card(384).name('静水流涌之辉').since('v4.7.0').offline('v5').weapon().costSame(2).useCnt(0).perCnt(1)
        .description('【我方角色受到伤害或治疗后：】此牌累积1点「湖光」。；【角色进行「普通攻击」时：】如果已有12点「湖光」，则消耗12点，使此技能少花费2个[无色元素骰]且造成的伤害+1，并且治疗所附属角色1点。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/92753a699957dc63318f06ab506d7e41_8008667568462089258.png')
        .handle((card, event) => {
            const { hidx, heal, getdmg, trigger, execmds } = event;
            const triggers: Trigger[] = ['all-getdmg', 'all-heal'];
            const isTriggered = card.useCnt >= 12 && card.perCnt > 0;
            if (isTriggered) triggers.push('skilltype1');
            const cnt = heal.concat(getdmg).filter(v => v >= 0).length;
            return {
                triggers,
                isAddTask: trigger != 'skilltype1',
                addDmgCdt: isCdt(isTriggered, 1),
                minusDiceSkill: isCdt(isTriggered, { skilltype1: [0, 2, 0] }),
                exec: () => {
                    if (trigger == 'skilltype1') {
                        execmds.heal(1, { hidxs: hidx });
                        card.minusUseCnt(12);
                        card.minusPerCnt();
                    } else card.addUseCnt(cnt);
                }
            }
        }),

    311509: () => barrierWeapon(483, '团结').name('船坞长剑').since('v5.7.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/16/258999284/e9877c83e773561f7ff6592b3f4c1781_5275857443789679269.png'),

    312001: () => card(148).name('冒险家头带').offline('v2').relic().costSame(1).perCnt(3)
        .description('【角色使用「普通攻击」后：】治疗自身1点（每回合至多3次）。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75720734/c2617ba94c31d82bd4af6df8e74aac91_8306847584147063772.png')
        .handle((card, event) => {
            const { hero, execmds } = event;
            if (card.perCnt <= 0 || !hero.isHurt) return;
            execmds.heal(1, { hidxs: hero.hidx });
            return { triggers: 'after-skilltype1', exec: () => card.minusPerCnt() }
        }),

    312002: () => card(149).name('幸运儿银冠').offline('v2').relic().costAny(2).perCnt(1)
        .description('【角色使用「元素战技」后：】治疗自身2点（每回合1次）。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75720734/27d7021e8d3dc0ee1b6f271558179c77_4899141043311513249.png')
        .handle((card, event) => {
            const { hero, execmds } = event;
            if (card.perCnt <= 0 || !hero.isHurt) return;
            execmds.heal(2, { hidxs: hero.hidx });
            return { triggers: 'after-skilltype2', exec: () => card.minusPerCnt() }
        }),

    312003: () => card(150).name('游医的方巾').offline('v2').relic().costSame(1).perCnt(1)
        .description('【角色使用「元素爆发」后：】治疗所有我方角色1点（每回合1次）。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/27f34fa09a68f4de71cd8ce12b2ff2ea_7632599925994945499.png')
        .handle((card, event) => {
            const { heros, execmds } = event;
            if (card.perCnt <= 0 || !heros.hasHurt) return;
            execmds.heal(1, { hidxs: heros.allHidxs() });
            return { triggers: 'after-skilltype3', exec: () => card.minusPerCnt() }
        }),

    312004: () => card(151).name('赌徒的耳环').offline('v3').relic().costSame(1).perCnt(3).perCnt(0, 'v3.8.0', 'v3').notResetPerCnt()
        .description('【敌方角色被击倒后：】如果所附属角色为「出战角色」，则生成2个[万能元素骰]。（整场牌局限制3次）')
        .description('【敌方角色被击倒后：】如果所附属角色为「出战角色」，则生成2个[万能元素骰]。', 'v3.8.0', 'v3')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/c36e23e6486cfc14ba1afac19d73620e_6020851449922266352.png')
        .handle((card, event, ver) => {
            if (ver.gte('v3.8.0') && card.perCnt <= 0) return;
            return {
                triggers: 'kill',
                isAddTask: true,
                exec: () => {
                    const { hero, execmds } = event;
                    if (!hero.isFront) return true;
                    execmds.getDice(2, { element: DICE_COST_TYPE.Omni });
                    card.minusPerCnt();
                }
            }
        }),

    312005: () => card(152).name('教官的帽子').offline('v1').relic().costAny(2).perCnt(3)
        .description('【角色引发元素反应后：】生成1个此角色元素类型的元素骰。（每回合至多3次）')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/66b3c1346a589e0dea45a58cd4d65c5a_3513743616827517581.png')
        .handle((card, event) => {
            const { source, hero, execmds } = event;
            if (card.perCnt <= 0 || source != hero.id) return;
            execmds.getDice(1, { element: hero.element });
            return { triggers: ['elReaction', 'other-elReaction'], isAfterSkill: true, exec: () => card.minusPerCnt() }
        }),

    312006: () => card(153).name('流放者头冠').offline('v2').relic().costAny(2).perCnt(1)
        .description('【角色使用「元素爆发」后：】所有后台我方角色获得1点[充能]。（每回合1次）')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/dd30c7290b9379c5a1a91e0bb5d881c3_4746512653382401326.png')
        .handle((card, event) => {
            const { heros, execmds } = event;
            const hidxs = heros.getBackHidxs();
            const isTriggered = heros.some(h => hidxs.includes(h.hidx) && !h.isFullEnergy);
            if (card.perCnt <= 0 || !isTriggered) return;
            execmds.getEnergy(1, { hidxs });
            return { triggers: 'after-skilltype3', exec: () => card.minusPerCnt() }
        }),

    312007: () => card(154).name('华饰之兜').since('v3.5.0').offline('v3').relic().costSame(1).costAny(2, 'v4.0.0')
        .description('【其他我方角色使用「元素爆发」后：】所附属角色获得1点[充能]。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/02/27/12109492/82dc7fbd9334da0ca277b234c902a394_6676194364878839414.png')
        .handle((_, event) => {
            const { hero, execmds } = event;
            if (hero.isFullEnergy) return;
            execmds.getEnergy(1, { hidxs: hero.hidx });
            return { triggers: 'after-other-skilltype3' }
        }),

    312008: () => card(155).name('绝缘之旗印').since('v3.7.0').offline('v3').relic().costSame(2).costAny(3, 'v4.0.0').perCnt(1).perCnt(0, 'v4.1.0')
        .description('【其他我方角色使用「元素爆发」后：】所附属角色获得1点[充能]。；角色使用「元素爆发」造成的伤害+2。（每回合1次）')
        .description('【其他我方角色使用「元素爆发」后：】所附属角色获得1点[充能]。；角色使用「元素爆发」造成的伤害+2。', 'v4.1.0')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/361399b0aa575a2805da6765d3c0e17c_4972333427190668688.png')
        .handle((card, event, ver) => {
            const { hero, trigger, execmds } = event;
            if (trigger == 'after-other-skilltype3') {
                if (hero.isFullEnergy) return;
                execmds.getEnergy(1, { hidxs: hero.hidx });
            }
            const isAddDmg = ver.lt('v4.1.0') && !ver.isOffline || card.perCnt > 0;
            return {
                addDmgType3: isCdt(isAddDmg, 2),
                triggers: ['after-other-skilltype3', 'skilltype3'],
                exec: () => { trigger == 'skilltype3' && isAddDmg && card.minusPerCnt() }
            }
        }),

    312009: () => card(156).name('将帅兜鍪').since('v3.5.0').offline('v2').relic().costSame(2)
        .description('【行动阶段开始时：】为角色附属「【sts301201】」。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/02/27/12109492/86ed124f5715f96604248a48a57de351_6600927335776465307.png')
        .handle((_, { hidx, execmds }) => (execmds.getStatus(301201, { hidxs: hidx }), { triggers: 'phase-start' })),

    312010: () => card(157).name('千岩牢固').since('v3.7.0').offline('v4').relic().costSame(3).perCnt(1)
        .description('【行动阶段开始时：】为角色附属「【sts301201】」。；【角色受到伤害后：】如果所附属角色为「出战角色」，则生成1个此角色元素类型的元素骰。（每回合1次）')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/6b1e8983b34f821da73f7a93076a501e_3915605735095366427.png')
        .handle((card, event) => {
            const { hero, trigger, execmds } = event;
            if (trigger == 'phase-start') execmds.getStatus(301201, { hidxs: hero.hidx });
            return {
                triggers: ['phase-start', 'getdmg'],
                isAddTask: true,
                exec: () => {
                    if (trigger == 'phase-start') return;
                    if (card.perCnt <= 0 || !hero.isFront) return true;
                    execmds.getDice(1, { mode: CMD_MODE.FrontHero });
                    card.minusPerCnt()
                }
            }
        }),

    312011: () => card(158).name('虺雷之姿').since('v3.7.0').offline('v2').relic().costAny(2).costSame(2, 'v4.0.0').perCnt(1)
        .description('【对角色打出「天赋」或角色使用「普通攻击」时：】少花费1个元素骰。（每回合1次）')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/d136fc0fd368a268fe3adaba8c0e64bb_8574805937216108762.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            const { isMinusDiceTalent, isMinusDiceSkill } = event;
            const triggers: Trigger[] = [];
            if (isMinusDiceTalent) triggers.push('card');
            if (isMinusDiceSkill) triggers.push('skilltype1');
            return {
                minusDiceSkill: { skilltype1: [0, 0, 1] },
                minusDiceCard: isCdt(isMinusDiceTalent, 1),
                triggers,
                exec: () => card.minusPerCnt(),
            }
        }),

    312012: () => card(159).name('辰砂往生录').since('v3.7.0').offline('v2').relic().costAny(3).costSame(3, 'v4.0.0').perCnt(1)
        .description('【对角色打出「天赋」或角色使用「普通攻击」时：】少花费1个元素骰。（每回合1次）；【角色被切换为「出战角色」后：】本回合中，角色「普通攻击」造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/ad8e8b77b4efc4aabd42b7954fbc244c_7518202688884952912.png')
        .handle((card, event) => {
            const { hidx, trigger, isMinusDiceTalent, isMinusDiceSkill, execmds } = event;
            const isMinusCard = isMinusDiceTalent && card.perCnt > 0;
            if (trigger == 'switch-to') execmds.getStatus(301203, { hidxs: hidx });
            const triggers: Trigger[] = ['switch-to'];
            if (card.perCnt > 0) {
                if (isMinusCard) triggers.push('card');
                if (isMinusDiceSkill) triggers.push('skilltype1');
            }
            return {
                minusDiceSkill: isCdt(card.perCnt > 0, { skilltype1: [0, 0, 1] }),
                minusDiceCard: isCdt(isMinusCard, 1),
                triggers,
                exec: () => trigger != 'switch-to' && card.minusPerCnt(),
            }
        }),

    312013: () => card(160).name('无常之面').since('v3.7.0').offline('v1').relic().costAny(2).costSame(2, 'v4.0.0').perCnt(1)
        .description('【对角色打出「天赋」或角色使用「元素战技」时：】少花费1个元素骰。（每回合1次）')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/24/183046623/e2a6d4ad4958d5fff80bb17ec93189ab_7011820758446145491.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            const { isMinusDiceTalent, isMinusDiceSkill } = event;
            const triggers: Trigger[] = [];
            if (isMinusDiceTalent) triggers.push('card');
            if (isMinusDiceSkill) triggers.push('skilltype2');
            return {
                minusDiceSkill: { skilltype2: [0, 0, 1] },
                minusDiceCard: isCdt(isMinusDiceTalent, 1),
                triggers,
                exec: () => card.minusPerCnt(),
            }
        }),

    312014: () => card(161).name('追忆之注连').since('v3.7.0').offline('v1').relic().costAny(3).costSame(3, 'v4.0.0').perCnt(1)
        .description('【对角色打出「天赋」或角色使用「元素战技」时：】少花费1个元素骰。（每回合1次）；【如果角色具有至少2点[充能]，】就使角色「普通攻击」和「元素战技」造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/24/183046623/48be75f0a23375adb34789dcb1e95a97_850843251536084281.png')
        .handle((card, event) => {
            const { hero, isMinusDiceTalent, isMinusDiceSkill } = event;
            const isMinusCard = isMinusDiceTalent && card.perCnt > 0;
            const isAddDmg = Math.abs(hero.energy) >= 2;
            const triggers: Trigger[] = [];
            if (card.perCnt > 0) {
                if (isMinusCard) triggers.push('card');
                if (isMinusDiceSkill) triggers.push('skilltype2');
            }
            return {
                addDmgType1: isCdt(isAddDmg, 1),
                addDmgType2: isCdt(isAddDmg, 1),
                minusDiceSkill: isCdt(card.perCnt > 0, { skilltype2: [0, 0, 1] }),
                minusDiceCard: isCdt(isMinusCard, 1),
                triggers,
                exec: () => card.minusPerCnt(),
            }
        }),

    312015: () => card(162).name('海祇之冠').since('v4.1.0').offline('v3').relic().costSame(1).useCnt(0).notResetPerCnt()
        .description('我方角色每受到3点治疗，此牌就累计1个「海染泡沫」。（最多累积2个〔[slot]，当前已受到{pct}点治疗〕）；【角色造成伤害时：】消耗所有「海染泡沫」，每消耗1个都能使造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/09/25/258999284/dfea4a0c2219c145125277f8eddb8269_3306254185680856587.png')
        .handle((card, event) => {
            const { trigger, heal, skill } = event;
            const allHeal = heal.reduce((a, b) => a + Math.max(0, b), 0);
            if (trigger == 'all-heal' && (allHeal == 0 || card.useCnt == 2)) return;
            return {
                triggers: ['dmg', 'all-heal'],
                addDmgCdt: isCdt(skill?.isHeroSkill, card.useCnt),
                isAddTask: trigger == 'all-heal',
                isOrTrigger: true,
                exec: () => {
                    if (trigger == 'all-heal') {
                        card.setPerCnt(Math.max(card.useCnt * 3 - 6, card.perCnt - allHeal));
                        card.addUseCnt(Math.floor(-card.perCnt / 3));
                        card.setPerCnt(card.perCnt % 3);
                    } else if (trigger == 'dmg' && skill?.isHeroSkill) {
                        card.setUseCnt();
                    }
                }
            }
        }),

    312016: () => card(163).name('海染砗磲').since('v4.2.0').offline('v3').relic().costAny(3).useCnt(0).notResetPerCnt()
        .description('【入场时：】治疗所附属角色2点。；我方角色每受到3点治疗，此牌就累计1个「海染泡沫」。（最多累积2个〔[slot]，当前已受到{pct}点治疗〕）；【角色造成伤害时：】消耗所有「海染泡沫」，每消耗1个都能使造成的伤害+1。')
        .description('【入场时：】治疗所附属角色3点。；我方角色每受到3点治疗，此牌就累计1个「海染泡沫」。（最多累积2个〔[slot]，当前已受到{pct}点治疗〕）；【角色造成伤害时：】消耗所有「海染泡沫」，每消耗1个都能使造成的伤害+1。', 'v4.3.0', 'v3')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/11/07/258999284/16b4765f951281f2547ba40eeb994271_8658397109914249143.png')
        .handle((card, event, ver) => {
            const { trigger, heal, skill, cmds } = event;
            const allHeal = heal.reduce((a, b) => a + Math.max(0, b), 0);
            if (trigger == 'all-heal' && (allHeal == 0 || card.useCnt == 2)) return;
            cmds.heal(ver.lt('v4.3.0') ? 3 : 2);
            return {
                triggers: ['dmg', 'all-heal'],
                addDmgCdt: isCdt(skill?.isHeroSkill, card.useCnt),
                isAddTask: trigger == 'all-heal',
                notPreview: true,
                isOrTrigger: true,
                exec: () => {
                    if (trigger == 'all-heal') {
                        card.setPerCnt(Math.max(card.useCnt * 3 - 6, card.perCnt - allHeal));
                        card.addUseCnt(Math.floor(-card.perCnt / 3));
                        card.setPerCnt(card.perCnt % 3);
                    } else if (trigger == 'dmg' && skill?.isHeroSkill) {
                        card.setUseCnt();
                    }
                }
            }
        }),

    312017: () => card(164).name('沙王的投影').offline('v1').since('v4.2.0').relic().costSame(1).perCnt(1)
        .description('【入场时：】抓1张牌。；【所附属角色为出战角色期间，敌方受到元素反应伤害时：】抓1张牌。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/11/07/258999284/fe25340f51936207ac2a9e71a8cad87e_3874053549243035788.png')
        .handle((card, event) => {
            const { hero, hasDmg, cmds, execmds } = event;
            cmds.getCard(1);
            if (card.perCnt <= 0 || !hero.isFront || !hasDmg) return;
            execmds.getCard(1);
            return { triggers: 'get-elReaction-oppo', exec: () => card.minusPerCnt() }
        }),

    312018: () => card(304).name('饰金之梦').since('v4.3.0').offline('v4').relic().costSame(3).costAny(3, 'v4.5.0').perCnt(2)
        .description('【入场时：】生成1个所附属角色类型的元素骰。如果我方队伍中存在3种不同元素类型的角色，则改为生成2个。；【所附属角色为出战角色期间，敌方受到元素反应伤害时：】抓1张牌。（每回合至多2次）')
        .description('【入场时：】生成1个所附属角色类型的元素骰。如果我方队伍中存在3种不同元素类型的角色，则则额外生成1个[万能元素骰]。；【所附属角色为出战角色期间，敌方受到元素反应伤害时：】抓1张牌。（每回合至多2次）', 'v4.5.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/18/258999284/b0f1283d8fec75259495c4ef24cc768a_277942760294951822.png')
        .handle((card, event, ver) => {
            const { heros, hero, hasDmg, cmds, execmds } = event;
            const isExtra = new Set(heros.map(h => h.element)).size == 3;
            if (ver.lt('v4.5.0') && !ver.isOffline) {
                cmds.getDice(1, { element: hero.element });
                if (isExtra) cmds.getDice(1, { element: DICE_COST_TYPE.Omni });
            } else {
                cmds.getDice(1 + +isExtra, { element: hero.element });
            }
            if (card.perCnt <= 0 || !hero.isFront || !hasDmg) return;
            execmds.getCard(1);
            return { triggers: 'get-elReaction-oppo', exec: () => card.minusPerCnt() }
        }),

    312019: () => card(305).name('浮溯之珏').since('v4.3.0').offline('v4').relic().costSame(0).perCnt(1)
        .description('【角色使用「普通攻击」后：】抓1张牌。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/12/258999284/8ac2175960ea0dace83f9bd76efb70ef_3923530911851671969.png')
        .handle((card, { execmds }) => (execmds.getCard(1), { triggers: isCdt(card.perCnt > 0, 'after-skilltype1'), exec: () => card.minusPerCnt() })),

    312020: () => card(306).name('来歆余响').since('v4.3.0').offline('v3').relic().costSame(2).perCnt(0b11)
        .description('【角色使用「普通攻击」后：】抓1张牌。（每回合1次）；【角色使用技能后：】如果我方元素骰数量不多于手牌数量，则生成1个所附属角色类型的元素骰。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/18/258999284/d9db70a7475940b91d63699e1276678d_8473736559088406285.png')
        .handle((card, event) => {
            const { hero, hcardsCnt, dicesCnt, execmds, trigger } = event;
            const isGetCard = trigger == 'after-skilltype1' && (card.perCnt >> 0 & 1) == 1;
            const isGetDice = trigger == 'after-skill' && dicesCnt <= hcardsCnt && (card.perCnt >> 1 & 1) == 1;
            if (isGetCard) execmds.getCard(1);
            if (isGetDice) execmds.getDice(1, { element: hero.element });
            return {
                triggers: ['after-skill', 'after-skilltype1'],
                exec: () => {
                    if (isGetCard) card.setPerCnt(card.perCnt & ~(1 << 0));
                    if (isGetDice) card.setPerCnt(card.perCnt & ~(1 << 1));
                }
            }
        }),

    312021: () => card(307).name('灵光明烁之心').offline('v1').since('v4.3.0').relic().costSame(0).perCnt(1)
        .description('【角色受到伤害后：】如果所附属角色为「出战角色」，则抓1张牌。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/18/258999284/3a2b86994907366639498965934b1d99_16804113149239958.png')
        .handle((card, event) => ({
            triggers: isCdt(card.perCnt > 0, 'getdmg'),
            isAddTask: true,
            exec: () => {
                const { hero, execmds } = event;
                if (!hero.isFront) return true;
                execmds.getCard(1);
                card.minusPerCnt()
            }
        })),

    312022: () => card(308).name('花海甘露之光').since('v4.3.0').offline('v3').relic().costSame(1).perCnt(1)
        .description('【角色受到伤害后：】如果所附属角色为「出战角色」，则抓1张牌，并且在本回合结束阶段中治疗所附属角色1点。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/18/258999284/aaaf307c3c9725d0c8f0be7d264e04bd_9827908420304255.png')
        .handle((card, event) => {
            const { hero, execmds, trigger } = event;
            if (trigger == 'phase-end' && card.perCnt <= 0) execmds.heal(1, { hidxs: hero.hidx });
            return {
                triggers: ['getdmg', 'phase-end'],
                isAddTask: true,
                exec: () => {
                    if (trigger == 'phase-end') return card.perCnt > 0;
                    if (card.perCnt <= 0 || !hero.isFront) return true;
                    execmds.getCard(1);
                    card.minusPerCnt();
                }
            }
        }),

    312023: () => card(328).name('老兵的容颜').since('v4.4.0').offline('v5').relic().costAny(2).useCnt(0).perCnt(1).isResetUseCnt()
        .description('【角色受到伤害或治疗后：】根据本回合触发此效果的次数，执行不同的效果。；【第一次触发：】生成1个此角色类型的元素骰。；【第二次触发：】抓1张牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/27/258999284/166e56c3c68e531c97f4fdfde1adde06_4511818010196081435.png')
        .handle((card, event) => ({
            triggers: ['getdmg', 'heal'],
            isAddTask: true,
            exec: () => {
                if (card.perCnt <= 0) return true;
                const { hero, execmds } = event;
                if (card.useCnt == 0) execmds.getDice(1, { element: hero.element });
                else execmds.getCard(1);
                if (card.addUseCnt() == 2) card.minusPerCnt();
            }
        })),

    312024: () => card(385).name('逐影猎人').since('v4.7.0').offline('v5').relic().costAny(3).useCnt(0).perCnt(1).isResetUseCnt()
        .description('【角色受到伤害或治疗后：】根据本回合触发此效果的次数，执行不同的效果。；【第一次触发：】生成1个此角色类型的元素骰。；【第二次触发：】抓1张牌。；【第四次触发：】生成1个此角色类型的元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/8d877f34a6ce748ac2f474d83fa05785_4045703223333362794.png')
        .handle((card, event) => ({
            triggers: ['getdmg', 'heal'],
            isAddTask: true,
            exec: () => {
                if (card.perCnt <= 0) return true;
                const { hero, execmds } = event;
                if (card.useCnt == 1) execmds.getCard(1);
                else if (card.useCnt != 2) execmds.getDice(1, { element: hero.element });
                if (card.addUseCnt() == 4) card.minusPerCnt();
            }
        })),

    312025: () => card(343).name('黄金剧团的奖赏').since('v4.5.0').offline('v4').relic().costSame(0).useCnt(0)
        .description('【结束阶段：】如果所附属的角色在后台，则此牌累积1点「报酬」。（最多累积2点）；【对角色打出「天赋」或角色使用「元素战技」时：】此牌每有1点「报酬」，就将其消耗，以少花费1个元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/0f7dfce291215155b3a48a56c8c996c4_3799856037595257577.png')
        .handle((card, event) => {
            const { hero, hcard, trigger, isMinusDiceTalent, isMinusDiceSkill, minusDiceCard: mdc, minusDiceSkill, skill } = event;
            const isPhaseEnd = trigger == 'phase-end' && card.useCnt < 2 && !hero.isFront;
            const triggers: Trigger[] = ['phase-end'];
            if (isMinusDiceTalent) triggers.push('card');
            if (isMinusDiceSkill) triggers.push('skilltype2');
            return {
                minusDiceSkill: { skilltype2: [0, 0, card.useCnt] },
                minusDiceCard: isCdt(isMinusDiceTalent, card.useCnt),
                triggers,
                isAddTask: isPhaseEnd,
                exec: () => {
                    if (isPhaseEnd) {
                        card.addUseCnt();
                    } else if (trigger == 'card' && hcard) {
                        card.minusUseCnt(hcard.rawDiceCost - mdc);
                    } else if (trigger == 'skilltype2' && skill) {
                        card.minusUseCnt(skill.rawDiceCost - minusDiceSkill.find(([eid]) => eid == card.entityId)![1]);
                    }
                }
            }
        }),

    312026: () => card(386).name('黄金剧团').since('v4.7.0').offline('v5').relic().costSame(2).useCnt(0)
        .description('【结束阶段：】如果所附属的角色在后台，则此牌累积2点「报酬」。（最多累积4点）；【对角色打出「天赋」或角色使用「元素战技」时：】此牌每有1点「报酬」，就将其消耗，以少花费1个元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/bbe185732644f5d29e9097985c4c09a8_8068337050754144727.png')
        .handle((card, event) => {
            const { hero, hcard, trigger, isMinusDiceTalent, isMinusDiceSkill, minusDiceCard: mdc, minusDiceSkill, skill } = event;
            const isPhaseEnd = trigger == 'phase-end' && card.useCnt < 4 && !hero.isFront;
            const triggers: Trigger[] = ['phase-end'];
            if (isMinusDiceTalent) triggers.push('card');
            if (isMinusDiceSkill) triggers.push('skilltype2');
            return {
                minusDiceSkill: { skilltype2: [0, 0, card.useCnt] },
                minusDiceCard: isCdt(isMinusDiceTalent, card.useCnt),
                triggers,
                isAddTask: isPhaseEnd,
                exec: () => {
                    if (isPhaseEnd) {
                        card.addUseCntMax(4, 2);
                    } else if (trigger == 'card' && hcard) {
                        card.minusUseCnt(hcard.rawDiceCost - mdc);
                    } else if (trigger == 'skilltype2' && skill) {
                        card.minusUseCnt(skill.rawDiceCost - minusDiceSkill.find(([eid]) => eid == card.entityId)![1])
                    }
                }
            }
        }),

    312027: () => card(356).name('紫晶的花冠').since('v4.6.0').offline('v4').relic().costSame(0).costSame(1, 'v6.0.0').useCnt(0).perCnt(2, 'v6.0.0')
        .description('【敌方受到伤害后：】如果此伤害是[草元素伤害]或发生了[草元素相关反应]，则累积1枚「花冠水晶」。（最多叠加到2）；【行动阶段开始时：】如果「花冠水晶」数量为2，则本回合内下次我方引发元素反应时伤害额外+2。')
        .description('【所附属角色为出战角色，敌方受到[草元素伤害]后：】累积1枚「花冠水晶」。如果「花冠水晶」大于等于我方手牌数，则生成1个随机基础元素骰。（每回合至多生成2个）', 'v6.0.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/e431910b741b3723c64334265ce3e93e_3262613974155239712.png')
        .handle((card, event, ver) => {
            const { hero, hcardsCnt, execmds, trigger, hasDmg } = event;
            if (ver.lt('v6.0.0') && !ver.isOffline) {
                if (!hero.isFront) return;
                const isGetDice = card.useCnt + 1 >= hcardsCnt && card.perCnt > 0;
                if (isGetDice) execmds.getDice(1, { mode: CMD_MODE.Random });
                return {
                    triggers: 'Dendro-getdmg-oppo',
                    isAddTask: true,
                    exec: () => {
                        card.addUseCnt();
                        if (isGetDice) card.minusPerCnt();
                    }
                }
            }
            if (!hasDmg && trigger != 'phase-start') return;
            const triggers: Trigger[] = [];
            if (card.useCnt < 2) triggers.push('Dendro-getdmg-oppo', 'get-elReaction-Dendro-oppo');
            if (trigger == 'phase-start' && card.useCnt == 2) {
                execmds.getStatus(301209);
                triggers.push(trigger);
            }
            return {
                triggers,
                isAddTask: true,
                isOrTrigger: true,
                exec: () => { trigger != 'phase-start' && card.addUseCnt() }
            }
        }),

    312028: () => card(387).name('乐园遗落之花').since('v4.7.0').offline('v4').relic().costSame(2).useCnt(0).perCnt(2)
        .description('【敌方受到伤害后：】如果此伤害是[草元素伤害]或发生了[草元素相关反应]，则累积1枚「花冠水晶」。（最多叠加到5）；【行动阶段开始或我方触发元素反应时：】如果「花冠水晶」数量为5，则生成1个[万能元素骰]，并抓1张牌。（每回合2次）')
        .description('【所附属角色为出战角色，敌方受到[草元素伤害]或发生了[草元素相关反应]后：】累积2枚「花冠水晶」。如果「花冠水晶」大于等于我方手牌数，则生成1个[万能元素骰]。（每回合至多生成2个）', 'v6.0.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/5a997c90413e44f8147b136856facd2b_8759080322483134287.png')
        .handle((card, event, ver) => {
            const { hero, hcardsCnt, execmds, hasDmg, trigger } = event;
            if ((ver.lt('v6.0.0') && !ver.isOffline) ? !hero.isFront : (!hasDmg && trigger != 'phase-start')) return;
            const isTriggered = card.perCnt > 0 && ((ver.lt('v6.0.0') && !ver.isOffline) ?
                card.useCnt + 2 >= hcardsCnt :
                (card.useCnt == 5 && (trigger == 'phase-start' || trigger.includes('elReaction')) ||
                    card.useCnt == 5 && trigger == 'get-elReaction-Dendro-oppo'));
            if (isTriggered) {
                execmds.getDice(1, { element: DICE_COST_TYPE.Omni });
                if (ver.gte('v6.0.0') || ver.isOffline) execmds.getCard(1);
            }
            const triggers: Trigger[] = [];
            if ((ver.lt('v6.0.0') && !ver.isOffline) || card.useCnt < 5) triggers.push('Dendro-getdmg-oppo', 'get-elReaction-Dendro-oppo');
            if ((ver.gte('v6.0.0') || ver.isOffline) && isTriggered) triggers.push('phase-start', 'elReaction', 'other-elReaction');
            return {
                triggers,
                isAddTask: true,
                isOrTrigger: true,
                exec: () => {
                    if ((ver.lt('v6.0.0') && !ver.isOffline) || card.useCnt < 5) card.addUseCnt((ver.lt('v6.0.0') && !ver.isOffline) ? 2 : 1);
                    if (isTriggered) card.minusPerCnt();
                }
            }
        }),

    312029: () => card(403).name('角斗士的凯旋').since('v4.8.0').offline('v5').relic().costSame(0).perCnt(1)
        .description('【角色使用「普通攻击」时：】如果我方手牌数量不多于2，则少消耗1个元素骰。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/7c41bdc8b55d96ceafee346cd339e564_7638181105517812729.png')
        .handle((card, event) => {
            const { hcardsCnt, isMinusDiceSkill } = event;
            if (hcardsCnt > 2 || card.perCnt <= 0) return;
            return {
                triggers: isCdt(isMinusDiceSkill, 'skilltype1'),
                minusDiceSkill: { skilltype1: [0, 0, 1] },
                exec: () => card.minusPerCnt(),
            }
        }),

    312030: () => card(427).name('指挥的礼帽').since('v5.1.0').offline('v5').relic().costSame(1).perCnt(1)
        .description('【我方切换到所附属角色后：】[舍弃]1张[当前元素骰费用]最高的手牌，将2个元素骰转换为[万能元素骰]，并使角色下次使用技能或打出「天赋」时少花费1个元素骰。（每回合1次）')
        .description('【我方切换到所附属角色后：】[舍弃]1张手牌，将2个元素骰转换为[万能元素骰]，并使角色下次使用技能或打出「天赋」时少花费1个元素骰。（每回合1次）', 'v5')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/04/258999284/a304d1400ed0bcb463f93b2be2558833_8026218308357759960.png')
        .handle((card, event, ver) => {
            const { hcardsCnt, hidx, execmds } = event;
            if (card.perCnt <= 0 || hcardsCnt == 0) return;
            execmds.discard({ mode: ver.isOffline ? CMD_MODE.Random : CMD_MODE.HighHandCard })
                .changeDice({ cnt: 2 })
                .getStatus(301204, { hidxs: hidx });
            return { triggers: 'switch-to', notPreview: ver.gte('v6.1.0'), exec: () => card.minusPerCnt() }
        }),

    312031: () => card(439).name('少女易逝的芳颜').since('v5.2.0').relic().costSame(1).perCnt(2)
        .description('【附属角色受到圣遗物以外的治疗后：】治疗我方受伤最多的角色1点。（每回合至多触发2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/11/17/258999284/f2d558606c493ca9b41c6cb9224f4a0c_3510396940887157125.png')
        .handle((card, event) => {
            const { source, heros, execmds } = event;
            if (card.perCnt <= 0 || source.toString().startsWith('312') || !heros.hasHurt) return;
            execmds.heal(1, { target: CMD_MODE.MaxHurt });
            return { triggers: 'heal', exec: () => card.minusPerCnt() }
        }),

    312032: () => card(448).name('魔战士的羽面').since('v5.3.0').relic().costSame(1).costAny(2, 'v6.4.0').perCnt(1)
        .description('【附属角色使用[特技]后：】获得1点[充能]。（每回合1次)')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/12/31/258999284/7a6508ce85f6e89913c30f37d158150e_142786359709140614.png')
        .handle((card, event) => {
            const { hero, execmds } = event;
            if (card.perCnt <= 0 || hero.isFullEnergy) return;
            execmds.getEnergy(1, { hidxs: hero.hidx });
            return { triggers: 'vehicle', exec: () => card.minusPerCnt() }
        }),

    312033: () => card(484).name('诸圣的礼冠').since('v5.7.0').relic().costSame(1).perCnt(2)
        .description('【附属角色消耗「夜魂值」后：】该角色下次技能或[特技]造成伤害+1。（每回合2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/16/258999284/9541c5197827be760578bf40262e2308_6667104550486422326.png')
        .handle((card, event) => {
            const { execmds, sourceHidx, hidx } = event;
            if (card.perCnt <= 0 || hidx != sourceHidx) return;
            execmds.getStatus(301205, { hidxs: hidx });
            return { triggers: 'consumeNightSoul', exec: () => card.minusPerCnt() }
        }),

    312034: () => card(485).name('烬城勇者绘卷').since('v5.7.0').relic().costAny(3).perCnt(1)
        .description('【附属角色消耗「夜魂值」后：】使我方[充能]未满的一个角色获得1点[充能]，重复1次。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/16/258999284/51f24ba726b7df1001b780a64b34b000_192944399212306775.png')
        .handle((card, event) => {
            const { execmds, heros, sourceHidx, hidx } = event;
            if (card.perCnt <= 0 || heros.every(h => h.isFullEnergy) || sourceHidx != hidx) return;
            const heroEnergy = heros.map(h => [h.energy, h.maxEnergy]);
            let count = 2;
            for (let i = 0; i < heros.length; ++i) {
                const chidx = (hidx + i) % heros.length;
                const [energy, maxEnergy] = heroEnergy[chidx];
                if (energy < maxEnergy) {
                    execmds.getEnergy(1, { hidxs: chidx });
                    ++heroEnergy[chidx][0];
                    --i;
                    if (--count == 0) break;
                }
            }
            return { triggers: 'consumeNightSoul', exec: () => card.minusPerCnt() }
        }),

    312035: () => card(498).name('失冕的宝冠').since('v5.8.0').relic().costSame(0).perCnt(1)
        .description('【我方触发燃烧反应后：】敌方当前出战角色下次受到的伤害+1。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/a07abd9a0293de4d38465e7400f469df_5197862534515354088.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            event.execmds.getStatus(301206, { isPriority: true, isOppo: true });
            return { triggers: ['Burning', 'other-Burning'], exec: () => card.minusPerCnt() }
        }),

    312036: () => card(499).name('异想零落的圆舞').since('v5.8.0').relic().costSame(0).perCnt(1)
        .description('【附属角色使用技能后：】双方出战角色附属1层【sts122】。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/69608df44c68474a42b56815aa719a7b_3412336312318091228.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            event.execmds.getStatus(122).getStatus(122, { isOppo: true });
            return { triggers: 'after-skill', exec: () => card.minusPerCnt() }
        }),

    312037: () => card(512).name('宗室面具').since('v6.0.0').relic().costSame(0).perCnt(1)
        .description('【附属角色使用元素爆发后：】我方下一个角色本回合内造成的伤害+1。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/09/08/258999284/99517acb13ab84d9312ca092d09d664d_2140052692312596706.png')
        .handle((card, event) => {
            const { heros, execmds } = event;
            if (heros.length < 2 || card.perCnt <= 0) return;
            execmds.getStatus(301208, { hidxs: heros.getNextBackHidx() });
            return { triggers: 'after-skilltype3', exec: () => card.minusPerCnt() }
        }),

    312038: () => card(513).name('未竟的遐思').since('v6.0.0').relic().costSame(2).perCnt(2)
        .description('我方【smn115】以及造成的燃烧反应伤害+1。（每回合2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/09/08/258999284/77ccf2b24659135fed595253ac237ba3_4546566910297666745.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            const triggers: Trigger[] = ['Burning'];
            if (event.isSummon == 115) triggers.push('dmg');
            return { triggers, addDmgCdt: 1, exec: () => card.minusPerCnt() }
        }),

    312039: () => card(514).name('谐律异想断章').since('v6.0.0').relic().costSame(2).perCnt(1)
        .description('【附属角色使用技能后：】我方所有角色附属1层【sts122】，下次我方角色使用技能时少花费1个元素骰。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/09/08/258999284/99517acb13ab84d9312ca092d09d664d_5281795024856996087.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            const { heros, execmds } = event;
            execmds.getStatus(122, { hidxs: heros.allHidxs() }).getStatus(301207);
            return { triggers: 'after-skill', exec: () => card.minusPerCnt() }
        }),

    312040: () => card(528).name('恶龙的单片镜').since('v6.1.0').relic().costSame(1).perCnt(1)
        .description('【附属角色使用「元素战技」后：】[冒险]1次。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/10/19/258999284/c076e204fb7c15485af1b8e21434894b_8763839258582566566.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            event.execmds.adventure();
            return { triggers: 'after-skilltype2', exec: () => card.minusPerCnt() }
        }),

    312041: () => card(529).name('昔日宗室之仪').since('v6.1.0').relic().costAny(3)
        .description('【入场时：】使所附属角色获得1点[充能]。；【所附属角色使用「元素爆发」后：】我方角色下3次造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/10/19/258999284/99517acb13ab84d9312ca092d09d664d_1023746029901190339.png')
        .handle((_, event) => {
            const { cmds, execmds } = event;
            cmds.getEnergy(1);
            execmds.getStatus(301210);
            return { triggers: 'after-skilltype3' }
        }),

    312043: () => card(539).name('水仙之梦').since('v6.2.0').relic().costSame(2).perCnt(2)
        .description('【附属角色使用技能后：】[冒险]1次。（每回合2次）；如果我方已经完成过冒险，则所附属角色造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/01/258999284/f2759f2fa53785fd6405f07a19734513_1976407380603703443.png')
        .handle((card, event) => {
            const { trigger, combatStatus, execmds } = event;
            if (trigger == 'skill') return { triggers: trigger, addDmgCdt: +combatStatus.has(171) }
            if (card.perCnt <= 0) return;
            execmds.adventure();
            return { triggers: 'after-skill', exec: () => card.minusPerCnt() }
        }),

    312044: () => card(552).name('被浸染的缨盔').since('v6.3.0').relic().costAny(2).perCnt(0b11)
        .description('【附属角色[重击]时：】造成的伤害+1。（每回合1次）；【附属角色[下落攻击]后：】生成1层【sts169】。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/01/08/258999284/8f7124edeb720e7a0af9775b14f8ed1c_6145607073913895391.png')
        .handle((card, event) => {
            const { trigger, isChargedAtk } = event;
            if (trigger == 'fallatk') {
                if ((card.perCnt >> 1 & 1) == 0) return;
                return { triggers: trigger, status: 169, exec: () => card.setPerCnt(card.perCnt & ~(1 << 1)) }
            }
            if (!isChargedAtk || (card.perCnt >> 0 & 1) == 0) return;
            return { triggers: 'skilltype1', addDmgCdt: 1, exec: () => card.setPerCnt(card.perCnt & ~(1 << 0)) }
        }),

    312045: () => card(590).name('角斗士的终幕礼').since('v6.6.0').relic().costAny(2).perCnt(2)
        .description('附属角色造成的[物理伤害]+1。；【我方仅附属角色未被击倒时：】附属角色的「普通攻击」少花费1个[无色元素骰]，并且造成伤害+1。（每回合2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/05/16/258999284/8e74faf57122378341bcb22cf37ed7eb_7741646099990271010.png')
        .handle((card, event) => {
            const { skill, heros, isMinusDiceSkill, trigger } = event;
            const isMinus = card.perCnt > 0 && heros.allHidxs().length == 1;
            const triggers: Trigger[] = ['dmg'];
            if (skill?.isHeroSkill) triggers.push('Physical-dmg');
            if (isMinus && isMinusDiceSkill) triggers.push('skilltype1');
            return {
                triggers,
                addDmgCdt: +(trigger == 'Physical-dmg') + +(isMinus && trigger == 'dmg'),
                minusDiceSkill: isCdt(isMinus, { skilltype1: [0, 1, 0] }),
                exec: () => trigger == 'skilltype1' && card.minusPerCnt(),
            }
        }),

    312046: () => card(627).name('昔时浮想之思').since('v7.1.0').relic().costSame(1).useCnt(0)
        .description('【我方角色获得圣遗物以外的治疗后：】此牌累积1点「渴盼」（最多累积到4层）。回合开始时，每有2层「渴盼」，治疗所附属角色1点。')
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6ab3168d/6bc5da5edafa106a62eef8f76f8a35a8.png')
        .handle((card, event) => {
            const { execmds, hidx, hero, source, trigger } = event;
            if (trigger == 'phase-start' && card.useCnt > 1 && hero.isHurt) {
                if (card.useCnt > 1) execmds.heal(Math.floor(card.useCnt / 2), { hidxs: hidx });
                return { triggers: trigger }
            }
            if (card.useCnt >= 4 || source.toString().startsWith('312')) return;
            return { triggers: 'all-heal', isAddTask: true, exec: () => card.addUseCnt() }
        }),

    312047: () => card(634).name('昔时之歌').since('v7.2.0').relic().costAny(2).useCnt(0)
        .description('【我方角色获得圣遗物以外的治疗后：】此牌累积1点「渴盼」（最多累积到4层）。回合开始时，每有2层「渴盼」，治疗所附属角色1点。如果有4层「渴盼」，则额外治疗1点，并且装备角色的伤害+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/11/02/258999284/7098b98a772230a4b805b9c9a21fe7c6_348263674532242049.png')
        .handle((card, event) => {
            const { execmds, hidx, hero, source, trigger } = event;
            const isFull = +(card.useCnt == 4);
            if (trigger == 'skill-dmg') return { triggers: trigger, addDmgCdt: isFull }
            if (trigger == 'phase-start' && card.useCnt > 1 && hero.isHurt) {
                if (card.useCnt > 1) execmds.heal(Math.floor(card.useCnt / 2) + isFull, { hidxs: hidx });
                return { triggers: trigger }
            }
            if (card.useCnt >= 4 || source.toString().startsWith('312')) return;
            return { triggers: 'all-heal', isAddTask: true, exec: () => card.addUseCnt() }
        }),

    312101: () => normalElRelic(165, ELEMENT_TYPE.Cryo).name('破冰踏雪的回音')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/65841e618f66c6cb19823657118de30e_3244206711075165707.png'),

    312102: () => advancedElRelic(166, ELEMENT_TYPE.Cryo).name('冰风迷途的勇士')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/9f6238a08b5844b652365304f05a4e8e_1667994661821497515.png'),

    312201: () => normalElRelic(167, ELEMENT_TYPE.Hydro).name('酒渍船帽')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/26c4d2daa8a4686107a39f372a2066f3_2037156632546120753.png'),

    312202: () => advancedElRelic(168, ELEMENT_TYPE.Hydro).name('沉沦之心')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/b415a4b00134ee115f7abd0518623f4f_8721743655470015978.png'),

    312301: () => normalElRelic(169, ELEMENT_TYPE.Pyro).name('焦灼的魔女帽')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/0d841e5b1b0bbf09b8fa1bb7a3e9125b_8584142007202998007.png'),

    312302: () => advancedElRelic(170, ELEMENT_TYPE.Pyro).name('炽烈的炎之魔女')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/fa55d0e05799d88270cc50bd7148bfcf_3804037770932131779.png'),

    312401: () => normalElRelic(171, ELEMENT_TYPE.Electro).name('唤雷的头冠')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/00d958c2d533c85d56613c0d718d9498_7034674946756695515.png'),

    312402: () => advancedElRelic(172, ELEMENT_TYPE.Electro).name('如雷的盛怒')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/3c5878d193077253d00e39f6db043270_1544021479773717286.png'),

    312501: () => normalElRelic(173, ELEMENT_TYPE.Anemo).name('翠绿的猎人之冠')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/ab97ddfef51292e8032722be4b90033c_7637964083886847648.png'),

    312502: () => advancedElRelic(174, ELEMENT_TYPE.Anemo).name('翠绿之影')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/b95596e3e5648849048417635b619e2e_2329852964215208759.png'),

    312601: () => normalElRelic(175, ELEMENT_TYPE.Geo).name('不动玄石之相')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/886a90f766bcecf0e8812513b7075638_2236001599325966947.png'),

    312602: () => advancedElRelic(176, ELEMENT_TYPE.Geo).name('悠古的磐岩')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/977478ceacb3093ecefcf986aeacc1c5_8889340500329632165.png'),

    312701: () => normalElRelic(177, ELEMENT_TYPE.Dendro).name('月桂的宝冠')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/ee4fbb8c86fcc3d54c5e6717b3b62ddb_7264725145151740958.png'),

    312702: () => advancedElRelic(178, ELEMENT_TYPE.Dendro).name('深林的记忆')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/8c84639efb7e6a9fb445daafdee873fe_8494733884893501982.png'),

    313001: () => card(413).name('异色猎刀鳐').since('v5.0.0').offline('v4').vehicle().costSame(0).useCnt(2)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/08/27/258999284/0d55e21afcc8d3c7cf6ced335e61d1ed_4875228470615091891.png'),

    313002: () => card(414).name('匿叶龙').since('v5.0.0').offline('v5').vehicle().costSame(1).useCnt(2)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/08/27/258999284/287e61466a4267642dd2a744082cd968_4105284594778183841.png'),

    313003: () => card(415).name('鳍游龙').since('v5.0.0').offline('v4').vehicle().costSame(2).useCnt(2)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/08/27/258999284/e09b424842396b5009b8507cdd1e24aa_6586947503862363.png'),

    313004: () => card(428).name('嵴锋龙').since('v5.1.0').offline('v5').vehicle().costSame(2).useCnt(2)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/04/258999284/34506374c580288b88c38dee3b6af998_278198034630026427.png'),

    313005: () => card(440).name('暝视龙').since('v5.2.0').offline('v5').vehicle().costSame(2).useCnt(2)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/11/13/258999284/73fa32443ce6c88b50cc8ef3546e5feb_8093849092566791328.png'),

    313006: () => card(449).name('绒翼龙').since('v5.3.0').offline('v5').vehicle().costSame(1).useCnt(2).useCnt(1, 'v5')
        .description('【入场时：】敌方出战角色附属【sts301302】。；【敌方附属有〖sts301302〗的角色切换为出战角色时：】我方获得1层【sts169】和【sts170】，并移除对方所有角色的【sts301302】。')
        .description('【附属角色切换为出战角色时：】如可能，[舍弃]1张手牌，将此次切换视为「[快速行动]」而非「[战斗行动]」，少花费1个元素骰。', 'v5')
        .description('【入场时：】敌方出战角色附属【sts301302】。；【附属角色切换为出战角色时，且敌方出战角色附属〖sts301302〗时：】如可能，[舍弃]1张[当前元素骰费用]最高的手牌，将此次切换视为「[快速行动]」而非「[战斗行动]」，少花费1个元素骰，并移除对方所有角色的【sts301302】。', 'v6.6.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/12/31/258999284/9a5a0408639062f81d7ed4007eea7a19_7598137844845621529.png')
        .handle((_, event, ver) => {
            const { eheros, eDmgedHero, hcardsCnt, switchHeroDiceCnt, cmds, execmds } = event;
            if (!ver.isOffline) cmds.getStatus(301302, { isOppo: true });
            if (ver.lt('v6.6.0')) {
                const triggers: Trigger[] = [];
                const isTriggered = hcardsCnt > 0 && (ver.isOffline || eDmgedHero.heroStatus.has(301302)) && switchHeroDiceCnt > 0;
                if (isTriggered) {
                    triggers.push('minus-switch-to');
                    execmds.discard({ mode: ver.isOffline ? CMD_MODE.Random : CMD_MODE.HighHandCard });
                }
                return {
                    triggers,
                    minusDiceHero: isCdt(isTriggered, 1),
                    isQuickAction: isTriggered,
                    notPreview: ver.gte('v6.1.0'),
                    exec: () => !ver.isOffline && eheros.forEach(h => h.heroStatus.get(301302)?.dispose()),
                }
            }
            if (!eDmgedHero.heroStatus.has(301302)) return;
            return {
                triggers: 'switch-oppo',
                status: [169, 170],
                exec: () => eheros.forEach(h => h.heroStatus.get(301302)?.dispose()),
            }
        }),

    313007: () => card(465).name('浪船').since('v5.5.0').offline('v4').vehicle().costSame(5).useCnt(2)
        .description('【入场时：】为我方附属角色提供2点[护盾]。；【附属角色切换至后台时：】此牌[可用次数]+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/4687e93bcf167198eb10acc1b3008d0c_5520302002949225658.png')
        .handle((card, { cmds }) => (
            cmds.getStatus(301304), {
                triggers: 'switch-from',
                isAddTask: true,
                exec: () => card.addUseCnt(),
            }
        )),

    313008: () => card(473).name('突角龙').since('v5.6.0').vehicle().costAny(4).useCnt(2)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/05/06/258999284/192ce5481c21e740b4630a0602b3e5b5_5955176255097578471.png'),

    313009: () => card(486).name('呀！呀！').since('v5.7.0').vehicle().costSame(2).useCnt(2)
        .description('【入场时：】创建【sts301306】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/18/258999284/5c419d53dba2e426fbe77e1371119e0b_6168980388855550066.png')
        .handle((_, { cmds }) => cmds.getStatus(301306).res),

    313010: () => card(577).name('膨膨兽').since('v6.5.0').vehicle().costSame(1).useCnt(2)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/a14cd0222a0a7ca329ffe35d5ca16b3c_4876844031330752708.png'),

    321001: () => card(179).name('璃月港口').offline('v1').place().costSame(2)
        .description('【结束阶段：】抓2张牌。；[可用次数]：2。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/c9f669c64195790d3ca31ee6559360ab_669337352006808767.png'),

    321002: () => card(180).name('骑士团图书馆').offline('v1').place().costSame(0).costSame(1, 'v4.5.0')
        .description('【入场时：】选择任意元素骰重投。；【投掷阶段：】获得额外一次重投机会。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/cedc39cd65a6fde9ec51971973328b74_5542237863639059092.png'),

    321003: () => card(181).name('群玉阁').offline('v2').place().costSame(0)
        .description('【行动阶段开始时：】如果我方手牌数不多于3，则弃置此牌，生成1个[万能元素骰]。；【投掷阶段：】2个元素骰初始总是投出我方出战角色类型的元素。')
        .description('【投掷阶段：】2个元素骰初始总是投出我方出战角色类型的元素。', 'v4.5.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/a170755e85072e3672834ae9f4d558d5_593047424158919411.png'),

    321004: () => card(182).name('晨曦酒庄').place().costAny(3).costSame(2, 'v6.0.0')
        .description('【我方执行行动「切换角色」时：】少花费1个元素骰。（每回合2次）')
        .description('【我方执行行动「切换角色」时：】少花费1个元素骰。（每回合1次）', 'v4.8.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/27ea1b01a7d0011b40c0180e4fba0490_7938002191515673602.png'),

    321005: () => card(183).name('望舒客栈').offline('v2').place().costSame(2)
        .description('【结束阶段：】治疗受伤最多的我方后台角色2点。；[可用次数]：2')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/7ae272a8b40944f34630e0ec54c22317_1223200541912838887.png'),

    321006: () => card(184).name('西风大教堂').offline('v1').place().costSame(2)
        .description('【结束阶段：】治疗我方出战角色2点。；[可用次数]：2')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/e47492f5cf0d78f285c20ac6b38c8ed3_5642129970809736301.png'),

    321007: () => card(185).name('天守阁').since('v3.7.0').offline('v3').place().costSame(2)
        .description('【行动阶段开始时：】如果我方的元素骰包含5种不同的元素，则生成1个[万能元素骰]。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/a6f2b064d7711e30c742b802770bef71_3841942586663095539.png'),

    321008: () => card(186).name('鸣神大社').since('v3.6.0').offline('v3').place().costAny(3).costSame(2, 'v6.0.0')
        .description('【我方角色使用技能后：】如果元素骰总数为奇数，则生成1个[万能元素骰]。（每回合2次）')
        .description('【每回合自动触发1次：】生成1个随机的基础元素骰。；[可用次数]：3', 'v6.0.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/04/11/12109492/25bee82daa48f8018a4a921319ca2686_8817000056070129488.png'),

    321009: () => card(187).name('珊瑚宫').since('v3.7.0').offline('v3').place().costSame(2)
        .description('【结束阶段：】治疗所有我方角色1点。；[可用次数]：2')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/2d016c4db4d3ce5c383d4fdb2a33f3e9_8583073738643262052.png'),

    321010: () => card(188).name('须弥城').since('v3.7.0').offline('v3').place().costSame(2)
        .description('【对角色打出「天赋」或我方角色使用技能时：】如果我方元素骰数量不多于手牌数量，则少花费1个元素骰。（每回合1次）')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/a659c38687c72bdd6244b9ef3c28390b_972040861793737387.png'),

    321011: () => card(189).name('桓那兰那').since('v3.7.0').offline('v1').place().costSame(0)
        .description('【结束阶段：】收集最多2个未使用的元素骰。；【行动阶段开始时：】拿回此牌所收集的元素骰。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/d46d38ef070b2340e8ee9dfa697aad3f_8762501854367946191.png'),

    321012: () => card(190).name('镇守之森').since('v3.7.0').offline('v4').place().costSame(2).costSame(1, 'v6.0.0')
        .description('【我方选择行动前：】如果当前元素骰总数为偶数，则我方角色「普通攻击」少花费1个[无色元素骰]。；[可用次数]：4')
        .description('【行动阶段开始时：】如果我方不是「先手牌手」，则生成1个出战角色类型的元素骰。；[可用次数]：3', 'v6.0.0')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/5a543775e68a6f02d0ba6526712d32c3_5028743115976906315.png'),

    321013: () => card(191).name('黄金屋').since('v4.0.0').offline('v2').place().costSame(0)
        .description('【我方打出[当前元素骰]至少为3的「武器」或「圣遗物」手牌时：】少花费1个元素骰。（每回合1次）；[可用次数]：2')
        .description('【我方打出原本元素骰至少为3的「武器」或「圣遗物」手牌时：】少花费1个元素骰。（每回合1次）；[可用次数]：2', 'v6.4.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/08/12/203927054/b8d17f6fa027ce2ae0d7032daf5b0ee8_2325912171963958867.png'),

    321014: () => card(192).name('化城郭').since('v4.1.0').offline('v4').place().costSame(1)
        .description('【我方选择行动前，元素骰为0时：】生成1个[万能元素骰]。（每回合1次）；[可用次数]：3')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/09/24/258999284/5649867012fe98050232cf0b29c89609_1113164615099773768.png'),

    321015: () => card(193).name('风龙废墟').since('v4.2.0').offline('v2').place().costSame(2)
        .description('【入场时：】从牌组中随机抽取一张「天赋」牌。；【我方打出「天赋」牌，或我方角色使用原本元素骰消耗至少为4的技能时：】少花费1个元素骰。（每回合1次）；[可用次数]：3')
        .description('【入场时：】从我方牌库底展示卡牌，直到出现1张「天赋」牌为止，将这张「天赋」牌加入手牌，然后将你的牌库洗牌。；【我方打出「天赋」牌，或我方角色使用原本元素骰消耗至少为4的技能时：】少花费1个元素骰。（每回合1次）；[可用次数]：3', 'v2')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/11/07/258999284/1812234f8a4cbd2445ce3bc1387df37c_4843239005964574553.png'),

    321016: () => card(309).name('湖中垂柳').since('v4.3.0').offline('v4').place().costSame(1)
        .description('【结束阶段：】如果我方手牌数量不多于2，则抓2张牌。；[可用次数]：2')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/15/258999284/3e8a5c300c5c01f7fedaac87bd641d92_296932138041166470.png'),

    321017: () => card(310).name('欧庇克莱歌剧院').since('v4.3.0').offline('v5').place().costSame(1)
        .description('【我方选择行动前：】如果我方角色所装备卡牌的原本元素骰费用总和不比对方更低，则生成1个出战角色类型的元素骰。（每回合1次）；[可用次数]：3')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/17/258999284/d34719921cedd17675f38dccc24ebf43_8000545229587575448.png'),

    321018: () => card(344).name('梅洛彼得堡').since('v4.5.0').offline('v5').place().costSame(1)
        .description('【我方出战角色受到伤害或治疗后：】此牌累积1点「禁令」（可叠加，最多叠加到6）。；如果此牌已有6点「禁令」，则消耗6点，赋予对方1张随机手牌【sts208】。')
        .description('【我方出战角色受到伤害或治疗后：】此牌累积1点「禁令」（可叠加，最多叠加到6）。；如果此牌已有6点「禁令」，则消耗6点，[舍弃]对手随机一张牌。', 'v5')
        .description('【我方出战角色受到伤害或治疗后：】此牌累积1点「禁令」（可叠加，最多叠加到5）。；如果此牌已有5点「禁令」，则消耗5点，赋予对方1张随机手牌【sts208】。', 'v6.6.0')
        .description('【我方出战角色受到伤害或治疗后：】此牌累积1点「禁令」。（最多累积到4点）；【行动阶段开始时：】如果此牌已有4点「禁令」，则消耗4点，在敌方场上生成【sts301018】。', 'v6.4.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/41b42ed41f27f21f01858c0cdacd6286_8391561387795885599.png'),

    321019: () => card(357).name('清籁岛').since('v4.6.0').offline('v5').place().costSame(1)
        .description('【任意阵营的角色受到治疗后：】使该角色附属【sts301019】。；[持续回合]：2')
        .description('【任意阵营的角色受到治疗后：】该角色受到1点[穿透伤害]。；[可用次数]：2', 'v5')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/2bfc84b730feaf6a350373080d97c255_2788497572764739451.png'),

    321020: () => card(388).name('赤王陵').since('v4.7.0').place().costSame(1)
        .description('【对方累积抓3张牌后：】弃置此牌，在对方牌库顶生成1张【crd301020】。然后直到本回合结束前，对方每抓1张牌，就立刻生成1张【crd301020】随机地置入对方牌库中。')
        .description('【对方累积抓4张牌后：】弃置此牌，在对方牌库顶生成2张【crd301020】。然后直到本回合结束前，对方每抓1张牌，就立刻生成1张【crd301020】随机地置入对方牌库中。', 'v7.3.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/ad50dbbd94e8a1e52add8ad5efa5d61f_7946928210268600604.png'),

    321021: () => card(389).name('中央实验室遗址').since('v4.7.0').offline('v5').place().costSame(1)
        .description('【我方[舍弃]或[调和]1张牌后：】此牌累积1点「实验进展」。每当「实验进展」达到3点、6点、9点时，就获得1个[万能元素骰]。然后，如果「实验进展」至少为9点，则弃置此牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/519cc801980bbb5907f9a25ca017d03a_4463551389207387795.png'),

    321022: () => card(416).name('圣火竞技场').since('v5.0.0').offline('v4').place().costSame(2)
        .description('【我方使用技能或特技后：】此牌累积1点「角逐之焰」。；【「角逐之焰」达到2时：】生成1个随机基础元素骰。；【达到4时：】治疗我方出战角色2点。；【达到6时：】弃置此牌，使当前的我方出战角色在2回合内造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/08/24/258999284/1b4eb98d6fba0e8a0746a356a5d3f34c_7076497852083287608.png'),

    321023: () => card(429).name('特佩利舞台').since('v5.1.0').place().costSame(0)
        .description('【我方打出名称不存在于本局最初牌组的牌时：】此牌累积1点「瞩目」。；【敌方打出名称不存在于本局最初牌组的牌时：】此牌扣除1点「瞩目」。；【行动阶段开始时：】如果此牌有至少3点「瞩目」，则生成1个随机基础元素骰\\；如果此牌有至少1点「瞩目」，将1个元素骰转换为[万能元素骰]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/4b25dc7789eb47de50bf4f6d6001cfe6_5614159247725037900.png'),

    321024: () => card(441).name('「悬木人」').since('v5.2.0').place().costSame(0)
        .description('【我方打出名称不存在于本局最初牌组的牌时：】如果打出的牌[当前元素骰]费用不低于此牌的「极限运动点」，则生成1个随机基础元素骰，然后此牌累积1个「极限运动点」。')
        .description('【我方打出名称不存在于本局最初牌组的牌时：】如果打出的牌原本元素骰费用不低于此牌的「极限运动点」，则生成1个随机基础元素骰，然后此牌累积1个「极限运动点」。', 'v6.4.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/11/19/258999284/ee6915d12a55c0a65c9bb6cc9e0d1885_4525633690549389172.png'),

    321025: () => card(450).name('「流泉之众」').since('v5.3.0').place().costSame(2)
        .description('【我方「召唤物」*入场时：】使其[可用次数]+1。；[可用次数]：3')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/12/31/258999284/15deff457845725502df383e62e7c440_8867444785716505365.png'),

    321026: () => card(458).name('「花羽会」').since('v5.4.0').place().costSame(0)
        .description('【我方[舍弃]2张卡牌后：】我方下一个后台角色获得1层“下次切换至前台时，回复1个对应元素的骰子”。（可叠加，每次触发一层）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/02/10/258999284/635fd5e4f710374bb0ee919f77dd1776_8605976792632571882.png'),

    321027: () => card(466).name('「烟谜主」').since('v5.5.0').place().costSame(0)
        .description('此牌初始具有4点【灵觉】。；【我方[挑选]后：灵觉】-1。；【行动阶段开始时：】若【灵觉】为0，则移除自身，然后从3个随机元素骰费用为2的支援牌中[挑选]一个生成。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/1f83f6f34b1af8920ebf43d40ca51e8c_8682815555943814152.png'),

    321028: () => card(474).name('「沃陆之邦」').since('v5.6.0').place().costAny(3)
        .description('【我方角色[准备技能]时：】此角色获得3点【sts301025】。；【我方角色切换为出战角色后：】此角色获得2点【sts301025】。；（当锻炼层数到达3点时，治疗对应角色1点\\；当锻炼层数到达5点时，对应角色所造成的伤害+1）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/05/06/258999284/798cd8c757e991c5d54ae762f455fbf5_5369716917521459765.png'),

    321029: () => card(500).name('墨色酒馆').since('v5.8.0').place().costAny(2).simulanka()
        .description('【入场时：】从【crd301034】、【crd301035】、【crd301036】中随机生成1张手牌。；【我方宣布结束时：】随机触发我方1个[「希穆兰卡」召唤物]的「结束阶段」效果。；[可用次数]：3')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/27/258999284/89c42f0f21c5a933c9a8e9f9b1e6c1dd_8383963697306266892.png'),

    321030: () => card(501).name('星轨王城').since('v5.8.0').place().costSame(2).simulanka()
        .description('【入场时：】生成手牌【crd301033】。；【我方角色使用「元素战技」后：】下次打出【crd301033】少花费1个元素骰。（不可叠加）；【我方角色使用「元素爆发」后：】下次打出的【crd301033】效果量+1。（不可叠加）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/26/258999284/f721ecf8a6bec7cf87a07f7669d5a583_8349369588870331854.png'),

    321031: () => card(530).name('冒险家协会').since('v6.1.0').place().costSame(2)
        .description('【结束阶段：】[冒险]1次。；[可用次数]：3')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/10/19/258999284/82cd8a4a820b5608e57a3661dcb49b8f_8218775068142851712.png'),

    321035: () => card(561).name('银月之庭').since('v6.4.0').place().costSame(0)
        .description('【我方卡牌被赋予〖sts202〗或〖sts206〗时：】累计1点计数。；【行动阶段开始，且此卡牌计数达到3时：】移除3点计数，生成1个随机基础元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/24/288180982/9cba92d0f29a1547c9c68f3953efefc9_2717868289367730036.png'),

    321036: () => card(562).name('汐印石').since('v6.4.0').place().costSame(0)
        .description('【敌方每打出1张行动牌后：】赋予敌方[当前元素骰费用]最低的1张手牌【sts201】和【sts207】。；[可用次数]：2')
        .description('【行动阶段开始时：】赋予敌方随机1张手牌【sts201】和【sts207】。；[可用次数]：2', 'v7.3.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/24/288180982/0cb05c1020cc4d0eb0c6d89f8b65c968_8019206931954092523.png'),

    321037: () => card(563).name('霜月之坊').since('v6.4.0').place().costSame(4)
        .description('【入场时：】抓2张牌，治疗我方受伤最多的角色2点。；【结束阶段：】赋予我方随机2张手牌【sts202】。；[可用次数]：2')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/24/288180982/96ac16c6f3a14db71a147bc310768ee4_8186906079872455830.png'),

    321038: () => card(564).name('那夏镇').since('v6.4.0').place().costSame(1)
        .description('【结束阶段：】赋予我方随机2张[当前元素骰费用]大于等于2的手牌【sts206】。；[可用次数]：2；【此卡牌被弃置时：】如果可用次数为0，造成2点[物理伤害]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/88f8a62a5ba307e6f3339ec79332f19a_4331344383791656669.png'),

    321039: () => card(565).name('月矩力试验设计局').since('v6.4.0').place().costSame(2)
        .description('【结束阶段：】赋予我方牌组中随机2张牌【sts206】。；[可用次数]：2；【此卡牌在场上被弃置时：】抓2张赋予了【sts206】的卡牌，并使我方出战角色附属1层【sts172】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/a630853699c06ae11a28156bf7536308_1269977016405122929.png'),

    321040: () => card().name('层岩巨渊').since('v6.5.0').adventure().costSame(0)
        .description('【入场时：】在我方牌组中随机生成5张事件牌。；【冒险经历达到偶数次时：】生成1个随机基础元素骰并抓1张牌。；【冒险经历达到10次，我方单回合内打出2张名称不存在于本局最初牌组的牌时：】生成3个[万能元素骰]，然后弃置此卡牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/03/29/80663279/f28c26f99db147b058626925522e6e66_846506133598698955.png'),

    321041: () => card(602).name('噩梦的预兆').since('v6.7.0').place().costSame(0)
        .description('【〔*[card]打出及〕行动阶段开始时：】赋予敌方手牌中1张[当前元素骰费用]最高的手牌【sts201】，并赋予我方牌组顶的牌【sts201】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/06/27/258999284/32fab34b56223cd6acfde0c68231071c_6567708345911802501.png'),

    321042: () => card().name('千柱之殿').since('v7.2.0').adventure().costSame(0)
        .description('【入场时：】生成1张随机【藏品】。；【结束阶段：】收集至多2个我方未使用的元素骰，每收集1个，生成1张随机【藏品】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/11/03/258999284/f4e6d38c387026de8d5239c62ab80137_2764872864879970839.png')
        .explain('crd301043', 'crd301044', 'crd301045'),

    321043: () => card(640).name('伊比尼伯龙之眼').since('v7.3.0').place().costSame(6)
        .description('【此卡牌进入手牌时：】治疗我方受伤最多的角色1点。；【我方宣布结束时：】如果此牌在手牌中，则随机将其置于我方牌组中。；【入场与结束阶段时：】赋予我方随机4张手牌【sts202】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/12/15/258999284/ddb42f5c5d47da77a8a86d2ae5f25e2f_7695653684123284795.png')
        .handle((card, event) => {
            const { execmds, trigger, heros } = event;
            if (trigger == 'getcard') execmds.heal(1, { hidxs: heros.getMaxHurtHidxs() });
            if (trigger == 'end-phase') execmds.putCard({ card, mode: CMD_MODE.Random });
            return { triggers: ['getcard', 'end-phase'] }
        }),

    322001: () => card(194).name('派蒙').offline('v1').ally().costSame(3)
        .description('【行动阶段开始时：】生成2点[万能元素骰]。；[可用次数]：2。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/8b291b7aa846d8e987a9c7d60af3cffb_7229054083686130166.png'),

    322002: () => card(195).name('凯瑟琳').offline('v2').ally().costSame(1).costAny(2, 'v3.6.0')
        .description('【我方执行「切换角色」行动时：】将此次切换视为「[快速行动]」而非「[战斗行动]」。（每回合1次）')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/67cf3f813876e6df62f21dc45c378fa3_4407562376050767664.png'),

    322003: () => card(196).name('蒂玛乌斯').offline('v1').ally().costSame(2).useCnt(1)
        .description('【入场时：】此牌附带2个「合成材料」。如果我方牌组中初始包含至少6张「圣遗物」，则从牌组中随机抽取一张「圣遗物」牌。；【结束阶段：】补充1个「合成材料」。；【打出「圣遗物」手牌时：】如可能，则支付等同于「圣遗物」总费用数量的「合成材料」，以免费装备此「圣遗物」（每回合1次）')
        .description('【入场时：】此牌附带2个「合成材料」。；【结束阶段：】补充1个「合成材料」。；【打出「圣遗物」手牌时：】如可能，则支付等同于「圣遗物」总费用数量的「合成材料」，以免费装备此「圣遗物」（每回合1次）', 'v4.3.0')
        .description('【入场时：】此牌附带2个「合成材料」。；【结束阶段：】补充1个「合成材料」。；【打出「圣遗物」手牌时：】如可能，则支付等同于「圣遗物」总费用数量的「合成材料」，以免费装备此「圣遗物」（每回合1次）；【触发上述效果后：】抓1张牌。（整场牌局限制1次）', 'v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/839e1884908b6ce5e8bc2d27bde98f20_778730297202034218.png'),

    322004: () => card(197).name('瓦格纳').offline('v1').ally().costSame(2).useCnt(1)
        .description('【入场时：】此牌附带2个「锻造原胚」。如果我方牌组中初始包含至少3种不同的「武器」，则从牌组中随机抽取一张「武器」牌。；【结束阶段：】补充1个「锻造原胚」。；【打出「武器」手牌时：】如可能，则支付等同于「武器」总费用数量的「锻造原胚」，以免费装备此「武器」（每回合1次）')
        .description('【入场时：】此牌附带2个「锻造原胚」。；【结束阶段：】补充1个「锻造原胚」。；【打出「武器」手牌时：】如可能，则支付等同于「武器」总费用数量的「锻造原胚」，以免费装备此「武器」（每回合1次）', 'v4.3.0')
        .description('【入场时：】此牌附带2个「锻造原胚」。；【结束阶段：】补充1个「锻造原胚」。；【打出「武器」手牌时：】如可能，则支付等同于「武器」总费用数量的「锻造原胚」，以免费装备此「武器」（每回合1次）；【触发上述效果后：】抓1张牌。（整场牌局限制1次）', 'v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/9a47df734f5bd5d52ce3ade67cf50cfa_2013364341657681878.png'),

    322005: () => card(198).name('卯师傅').offline('v1').ally().costSame(1)
        .description('【打出「料理」事件牌后：】生成1个随机基础元素骰。（每回合1次）；【打出「料理」事件牌后：】从牌组中随机抽取1张「料理」事件牌。（整场牌局限制1次）')
        .description('【打出「料理」事件牌后：】生成1个随机基础元素骰。（每回合1次）', 'v4.1.0')
        .description('【打出「料理」事件牌后：】掷骰并获得1个元素骰。（每回合1次）；【打出「料理」事件牌后：】从我方牌库底展示卡牌，直到出现1张「料理」事件牌为止，将这张「料理」事件牌加入手牌，然后将你的牌库洗牌。（整场牌局限制1次）', 'v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/430ad3710929867f9a4da3cb40812181_3109488257851299648.png'),

    322006: () => card(199).name('阿圆').offline('v2').ally().costSame(2)
        .description('【打出「场地」支援牌时：】少花费2个元素骰。（每回合1次）')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/0fa92f9ea49deff80274c1c4702e46e3_5650398579643580888.png'),

    322007: () => card(200).name('提米').offline('v1').ally().costSame(0)
        .description('【每回合自动触发1次：】此牌累积1只「鸽子」。；如果此牌已累积3只「鸽子」，则弃置此牌，抓1张牌，并生成1点[万能元素骰]。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/638d754606562a2ff5aa768e9e0008a9_2604997534782710176.png'),

    322008: () => card(201).name('立本').offline('v1').ally().costSame(0)
        .description('【结束阶段：】收集我方未使用的元素骰（每种最多1个）。；【行动阶段开始时：】如果此牌已收集3个元素骰，则抓2张牌，生成2点[万能元素骰]，然后弃置此牌。')
        .description('【结束阶段：】从你元素骰区中选择最多3个元素骰放到此牌上（每种最多1个）。；【行动阶段开始时：】如果此牌上有3个以上的元素骰，则抓2张牌，生成2点[万能元素骰]。', 'v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/dbe203124b2b61d17f0c46523679ee52_7625356549640398540.png'),

    322009: () => card(202).name('常九爷').offline('v2').ally().costSame(0)
        .description('【双方角色使用技能后：】如果造成了[物理伤害]、[穿透伤害]或引发了【元素反应】，此牌积累1个「灵感」。；如果此牌已积累3个「灵感」，弃置此牌并抓2张牌。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/df918cc6348b04d9f287c9b2f429c35c_3616287504640722699.png'),

    322010: () => card(203).name('艾琳').offline('v2').ally().costSame(2)
        .description('【我方角色使用本回合使用过的技能时：】少花费1个元素骰。（每回合1次）')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/8c0a0d6b2fab8ef94f09ed61451ec972_2061140384853735643.png'),

    322011: () => card(204).name('田铁嘴').offline('v1').ally().costAny(2)
        .description('【结束阶段：】我方一名充能未满的角色获得1点[充能]。（出战角色优先）；[可用次数]：2')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/163adc79a3050ea18fc75293e76f1a13_607175307652592237.png'),

    322012: () => card(205).name('刘苏').offline('v2').ally().costSame(1)
        .description('【我方切换到一个没有[充能]的角色后：】使我方出战角色获得1点[充能]。（每回合1次）；[可用次数]：2')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/2d2a294488e6a5ecff2af216d1a4a81c_2786433729730992349.png'),

    322013: () => card(206).name('花散里').since('v3.7.0').offline('v3').ally().costSame(0)
        .description('【召唤物消失时：】此牌累积1点「大袚」进度。（最多累积3点）；【我方打出「武器」或「圣遗物」装备时：】如果「大袚」进度已达到3，则弃置此牌，使打出的卡牌少花费2个元素骰。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/874298075217770b022b0f3a02261a2a_7985920737393426048.png'),

    322014: () => card(207).name('鲸井小弟').since('v3.7.0').offline('v3').ally().costSame(0)
        .description('【行动阶段开始时：】生成1点[万能元素骰]。然后，如果对方的支援区未满，则将此牌转移到对方的支援区。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/8d008ff3e1a2b0cf5b4b212e1509726c_1757117943857279627.png'),

    322015: () => card(208).name('旭东').since('v3.7.0').offline('v1').ally().costAny(2)
        .description('【打出「料理」事件牌时：】少花费2个元素骰。（每回合1次）')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/a23ea3b4f3cb6b2df59b912bb418f5b8_1362269257088452771.png'),

    322016: () => card(209).name('迪娜泽黛').since('v3.7.0').offline('v3').ally().costSame(1)
        .description('【打出「伙伴」支援牌时：】少花费1个元素骰。（每回合1次）；【打出「伙伴」支援牌后：】从牌组中随机抽取1张「伙牌」支援牌。（整场牌局限1次）')
        .description('【打出「伙伴」支援牌时：】少花费1个元素骰。（每回合1次）', 'v4.1.0')
        .description('【打出「伙伴」支援牌时：】少花费1个元素骰。（每回合1次）；【打出「伙伴」支援牌后：】从我方牌库底展示卡牌，直到出现1张「伙牌」支援牌为止，将这张「伙牌」支援牌加入手牌，然后将你的牌库洗牌。（整场牌局限1次）', 'v3')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/f08622b4178df0e2856f22c5e89a5bbb_735371509950287883.png'),

    322017: () => card(210).name('拉娜').since('v3.7.0').offline('v2').ally().costSame(2)
        .description('【我方角色使用「元素战技」后：】生成1个我方下一个后台角色类型的元素骰。（每回合1次）')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/f0c19a49595f68895e309e5bf5760c1f_8058110322505961900.png'),

    322018: () => card(211).name('老章').since('v3.8.0').offline('v1').ally().costSame(1)
        .description('【我方打出「武器」手牌时：】少花费1个元素骰\\；我方场上每有1个已装备「武器」的角色，就额外少花费1个元素骰。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/07/14/183046623/c332425d700b588ed93ae01f9817e568_3896726709346713005.png'),

    322019: () => card(212).name('塞塔蕾').since('v4.0.0').offline('v4').ally().costSame(1)
        .description('【双方执行任何行动后，手牌数量为0时：】抓1张牌。；[可用次数]：3')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/08/12/203927054/b4a9b32d9ff26697821d3cf0f2444ef7_7283838166930329300.png'),

    322020: () => card(213).name('弥生七月').since('v4.1.0').offline('v1').ally().costSame(1)
        .description('【我方打出「圣遗物」手牌时：】少花费1个元素骰\\；如果我方场上已有2个装备「圣遗物」的角色，就额外少花费1个元素骰。（每回合1次）')
        .description('【我方打出「圣遗物」手牌时：】少花费1个元素骰\\；如果我方场上每有1个装备「圣遗物」的角色，就额外少花费1个元素骰。（每回合1次）', 'v4.6.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/09/24/258999284/09820a12324bca69fe30277287462e2f_7162251245504180312.png'),

    322021: () => card(311).name('玛梅赫').since('v4.3.0').offline('v5').ally().costSame(0)
        .description('【我方打出「玛梅赫」以外的「料理」/「场地」/「伙伴」/「道具」行动牌后：】随机生成1张「玛梅赫」以外的「料理」/「场地」/「伙伴」/「道具」行动牌，将其加入手牌。（每回合1次）；[可用次数]：3')
        .description('【我方打出「玛梅赫」以外的「料理」/「场地」/「伙伴」/「道具」行动牌后：】累计1点计数。；【行动阶段开始，且此卡牌计数达到3时：】从我方牌库底展示卡牌，直到出现1张「料理」/「场地」/「伙伴」/「道具」行动牌为止，将这张行动牌加入手牌，然后将你的牌库洗牌。', 'v5')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/17/258999284/eb0cb5b32a8c816b7f13c3d44d0a0fe4_6830305949958078300.png'),

    322022: () => card(329).name('婕德').since('v4.4.0').offline('v4').ally().costSame(1).costAny(2, 'v4.6.0')
        .description('此牌会记录本场对局中我方支援区弃置卡牌的数量，称为「阅历」。（最多6点〔[card]，当前为{desSptCnt}点〕）；【我方角色使用「元素爆发」后：】如果「阅历」至少为6，则弃置此牌，对我方出战角色附属【sts302205】。')
        .description('此牌会记录本场对局中我方支援区弃置卡牌的数量，称为「阅历」。（最多6点）；【我方角色使用「元素爆发」后：】如果「阅历」至少为5，则弃置此牌，生成【「阅历」-2】数量的[万能元素骰]。', 'v4.6.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/27/258999284/8931597db1022094e0ebdf3e91f5f44c_6917553066022383928.png'),

    322023: () => card(330).name('西尔弗和迈勒斯').since('v4.4.0').offline('v5').ally().costSame(1)
        .description('此牌会记录本场对局中敌方角色受到过的元素伤害种类数，称为「侍从的周到」。（最多4点〔[card]，当前为{elDmgCnt}点〕）；【结束阶段：】如果「侍从的周到」至少为3，则弃置此牌，然后抓「侍从的周到」点数的牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/27/258999284/e160832e6337e402fc01d5f89c042aa3_8868205734801507533.png'),

    322024: () => card(358).name('太郎丸').since('v4.6.0').offline('v5').ally().costAny(2)
        .description('【入场时：】生成4张【crd302202】，均匀地置入我方牌库中。；我方打出2张【crd302202】后：弃置此牌，召唤【smn302201】。')
        .description('【我方进行元素[调和]后：】累计1点计数，生成1个[万能元素骰]。（最多触发2次）；【行动阶段开始，且此卡牌计数达到2时：】弃置此牌，召唤【smn302201】。', 'v5')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/21981b1c1976bec9d767097aa861227d_6685318429748077021.png'),

    322025: () => card(359).name('白手套和渔夫').since('v4.6.0').offline('v5').ally().costSame(0)
        .description('【结束阶段：】生成1张【crd302203】，随机将其置入我方牌库顶部5张牌之中。；如果此牌的[可用次数]仅剩1次，则抓1张牌。；[可用次数]：2')
        .description('【行动阶段开始时：】使我方出战角色下次造成的伤害+1。；[可用次数]：2', 'v5')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/08e6d818575b52bd4459ec98798a799a_2502234583603653928.png'),

    322026: () => card(390).name('亚瑟先生').since('v4.7.0').ally().costSame(0)
        .description('【我方[舍弃]或[调和]1张牌后：】此牌累积1点「新闻线索」。（最多累积到2点）；【结束阶段：】如果此牌已累积2点「新闻线索」，则扣除2点，复制对方牌库顶的1张牌加入我方手牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/c2b793adbb8201b2e886bfd05b55b216_2354473128226348221.png'),

    322027: () => card(404).name('瑟琳').since('v4.8.0').ally().costAny(2)
        .description('【每回合自动触发1次：】将1张随机的「美露莘的声援」放入我方手牌。；[可用次数]：3')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/c4e68c446ec66d090c933d9765281e58_8386778533653121298.png'),

    322028: () => card(417).name('阿伽娅').since('v5.0.0').ally().costSame(1)
        .description('我方使用「特技」时：少花费1个元素骰。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/08/24/258999284/10e2b03ab56591fdebdeadd3dcd091dc_4193411804004313763.png'),

    322029: () => card(502).name('森林的祝福').since('v5.8.0').ally().costAny(2).simulanka()
        .description('【入场时及我方触发元素反应后：】从【crd301034】、【crd301035】、【crd301036】中随机生成1张加入手牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/26/258999284/7e91ccef12e069d4a989c75c67866698_6484654818732443668.png'),

    322030: () => card(503).name('预言女神的礼物').since('v5.8.0').ally().costAny(2).simulanka()
        .description('【入场时：】生成2张手牌【crd301033】，并生成2张【crd301033】，随机置入我方牌组中。；我方打出[「希穆兰卡」召唤物]后，使其效果量+1。；[可用次数]：2')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/27/258999284/45dae777fd99897142752609a238470f_3519286704122229551.png'),

    322031: () => card(540).name('西摩尔').since('v6.2.0').ally().costSame(1)
        .description('【入场时：】复制对方牌组顶的1张牌加入我方手牌。；【我方打出名称不存在于本局最初牌组的牌时：】[冒险]1次。（每回合1次，最多生效2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/01/258999284/3e08ff75ad19c325f12d3f7bfdaf40a2_8383436046919550983.png'),

    322032: () => card(553).name('玻娜与「绿松石」').since('v6.3.0').ally().costAny(2).perCnt(1)
        .description('【入场时：】[冒险]1次。；【我方使用「特技」后：】[冒险]1次。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/01/08/258999284/3609cbfd13a837e631514a752a882c14_3054248767389141569.png'),

    322033: () => card(578).name('乐平波琳').since('v6.5.0').ally().costSame(0)
        .description('【入场时：】[挑选]1个[投资计划]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/f255373e88c78033d76084c036cf03b4_8225790107404417194.png'),

    322034: () => card(591).name('涅朵奇卡').since('v6.6.0').ally().costSame(1)
        .description('【我方触发月感电、月绽放或月结晶反应时：】我方出战角色附属【sts172】。（每回合1次）')
        .description('【我方触发月感电或月绽放反应时：】我方出战角色附属【sts172】。（每回合1次）', 'v7.1.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/05/16/258999284/d0c44ee71c2abe3e2d6795279958d032_4093699726964281394.png'),

    322035: () => card(635).name('彩特琳德').since('v7.2.0').ally().costSame(1).costSame(0, 'v7.3.0')
        .description('【敌方打出名称不存在于我方本局最初牌组的牌时：】治疗我方受伤最多的角色1点。（每回合2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/11/02/258999284/5a7147e0e64316f0737e063f4ee45931_5711321190415668559.png'),

    322036: () => card(651).name('宁宁·黑蛋').since('v7.4.0').ally().costSame(0)
        .description('【〔*[card]入场时和〕行动阶段开始时：】如果我方牌组中包含至少3张[原本元素骰费用]不低于3的支援牌或事件牌，则从牌组中随机抽取1张。如果不满足，则弃置此牌。；【此卡牌在场上被弃置时：】将我方3个元素骰转换为[万能元素骰]。；[可用次数]：3')
        .src('#'),

    323001: () => card(214).name('参量质变仪').offline('v1').item().costAny(2)
        .description('【双方角色使用技能后：】如果造成了元素伤害，此牌积累1个「质变进度」。；此牌已累积3个「质变进度」时，弃置此牌并生成3个不同的基础元素骰。')
        .description('【双方角色使用技能后：】如果造成了元素伤害，此牌积累1个「质变进度」。；如果此牌已累积3个「质变进度」，则弃置此牌，投掷并获得3个元素骰。', 'v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/380f0bb73ffac88a2e8b60a1069a8246_3779576916894165131.png'),

    323002: () => card(215).name('便携营养袋').offline('v2').item().costSame(1).costSame(2, 'v4.1.0')
        .description('【入场时：】从牌组中随机抽取1张「料理」事件。；【我方打出「料理」事件牌时：】从牌组中随机抽取1张「料理」事件。（每回合1次）')
        .description('【入场时：】从我方牌库底展示卡牌，直到出现1张「料理」事件牌为止，将这张「料理」事件牌加入手牌，然后将你的牌库洗牌。；【我方打出「料理」事件牌时：】再次触发入场时效果。（每回合1次）', 'v2')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/158741257/ab41e76335be5fe031e9d2d6a4bc5cb1_7623544243734791763.png'),

    323003: () => card(216).name('红羽团扇').since('v3.7.0').offline('v2').item().costSame(2)
        .description('【我方切换角色后：】我方获得1层【sts169】和【sts170】。（每回合1次）')
        .description('【我方切换角色后：】本回合中，我方执行的下次「切换角色」行动视为「[快速行动]」而非「[战斗行动]」，并且少花费1个元素骰。（每回合1次）', 'v6.6.0', 'v2')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/e48e87cff7b902011afa232be419b12a_7174729288626413060.png'),

    323004: () => card(217).name('寻宝仙灵').since('v3.7.0').offline('v1').item().costSame(1)
        .description('【我方角色使用技能后：】此牌累积1个「寻宝线索」。；当此牌已累积3个「寻宝线索」时，弃置此牌并抓3张牌。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/4321ae941ccf75069eb630547df61e3c_1672242083656433331.png'),

    323005: () => card(312).name('化种匣').since('v4.3.0').offline('v2').item().costSame(0)
        .description('【我方打出[当前元素骰费用]至少为2的支援牌时：】少花费1个元素骰。（每回合1次）；[可用次数]：2')
        .description('【我方打出原本元素骰费用为1的支援牌时：】少花费1个元素骰。（每回合1次）；[可用次数]：2', 'v4.6.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/17/258999284/3a16ca3da02eaf503cc8169d5e29e938_8021832463219302062.png'),

    323006: () => card(313).name('留念镜').since('v4.3.0').offline('v4').item().costSame(1)
        .description('【我方打出「武器」/「圣遗物」/「场地」/「伙伴」手牌时：】如果本场对局中我方曾经打出过所打出牌的同名卡牌，则少花费2个元素骰。（每回合1次）；[可用次数]：2')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/17/258999284/aa32049459ce38daffbfe5dc82eb9303_2738230079920133028.png'),

    323007: () => card(345).name('流明石触媒').since('v4.5.0').offline('v3').item().costAny(3).costSame(2, 'v4.8.0').useCnt(0).isResetUseCnt()
        .description('【我方打出行动牌后：】如果此牌在场期间本回合中我方已打出3张行动牌，则抓1张牌并生成1个[万能元素骰]。（每回合1次〔[support]，当前已打出{unt}张〕）；[可用次数]：3')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/f705b86904d8413be39df62741a8c81e_885257763287819413.png'),

    323008: () => card(391).name('苦舍桓').since('v4.7.0').offline('v5').item().costSame(1).costSame(0, 'v4.8.0')
        .description('【行动阶段开始时：】[舍弃]最多2张[当前元素骰费用]最高的手牌，每[舍弃]1张，此牌就累积1点「记忆和梦」。（最多2点）；【我方角色使用技能时：】如果我方本回合未打出过行动牌，则消耗1点「记忆和梦」，以使此技能少花费1个元素骰。')
        .description('【行动阶段开始时：】[舍弃]最多2张手牌，每[舍弃]1张，此牌就累积1点「记忆和梦」。（最多2点）；【我方角色使用技能时：】如果我方本回合未打出过行动牌，则消耗1点「记忆和梦」，以使此技能少花费1个元素骰。', 'v5')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/67607b9684e9fb62a44f68c0f3a2e30c_5397809820905590818.png'),

    330001: () => card(218).name('旧时庭园').since('v3.8.0').offline('v3').legend().costSame(0)
        .description('【我方有角色已装备「武器」或「圣遗物」时，才能打出：】本回合中，我方下次打出「武器」或「圣遗物」装备牌时少花费2个元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/07/14/183046623/cd9d8158b2361b984da8c061926bb636_390832108951639145.png')
        .handle((_, { heros }) => ({ status: 300001, isValid: heros.some(h => h.weaponSlot != null || h.relicSlot != null) })),

    330002: () => card(219).name('磐岩盟契').since('v3.8.0').offline('v3').legend().costSame(0)
        .description('【我方剩余元素骰数量为0时，才能打出：】生成2个不同的基础元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/07/14/183046623/194eb0cdc9200aca52848d54b971743f_2099934631074713677.png')
        .handle((_, { cmds, dicesCnt }) => (cmds.getDice(2, { mode: CMD_MODE.Random }), { isValid: dicesCnt == 0 })),

    330003: () => card(220).name('愉舞欢游').since('v4.0.0').offline('v3').legend().costSame(0)
        .description('【我方出战角色的元素类型为‹1冰›/‹2水›/‹3火›/‹4雷›/‹7草›时，才能打出：】对我方所有具有元素附着的角色，附着我方出战角色类型的元素。')
        .description('【我方出战角色的元素类型为‹1冰›/‹2水›/‹3火›/‹4雷›/‹7草›时，才能打出：】对我方所有角色，附着我方出战角色类型的元素。', 'v4.2.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/08/12/203927054/f11867042dd52c75e73d7b2e68b03430_7080334454031898922.png')
        .handle((_, event, ver) => {
            const { hero, heros, cmds } = event;
            const elements: ElementType[] = [ELEMENT_TYPE.Cryo, ELEMENT_TYPE.Hydro, ELEMENT_TYPE.Pyro, ELEMENT_TYPE.Electro, ELEMENT_TYPE.Dendro];
            const hidxs = heros.allHidxs({ cdt: h => (ver.lt('v4.2.0') && !ver.isOffline) || h.attachElement.length > 0 });
            cmds.attach({ hidxs });
            return { isValid: elements.includes(hero.element) && hidxs.length > 0 }
        }),

    330004: () => card(221).name('自由的新风').since('v4.1.0').offline('v4').legend().costSame(0)
        .description('【本回合中，轮到我方行动期间有对方角色被击倒时：】本次行动结束后，我方可以再连续行动一次。；【[可用次数]：1】')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/09/24/258999284/bccf12a9c926bec7203e543c469ac58d_1423280855629304603.png')
        .handle(() => ({ status: 300002 })),

    330005: () => card(222).name('万家灶火').since('v4.2.0').offline('v4').legend().costSame(0)
        .description('【第1回合打出此牌时：】如果我方牌组中初始包含至少4/2张不同的「天赋」牌，则抓2/1张「天赋」牌。；【第2回合及以后打出此牌时：】我方抓【当前回合数-1】数量的牌。（最多抓4张〔，当前为回合{round}〕）')
        .description('【第1回合打出此牌时：】如果我方牌组中初始包含至少2张不同的「天赋」牌，则抓1张「天赋」牌。；【第2回合及以后打出此牌时：】我方抓【当前回合数-1】数量的牌。（最多抓4张〔，当前为回合{round}〕）', 'v7.0.0')
        .description('我方抓【当前回合数-1】数量的牌。（最多抓4张）', 'v4.7.0')
        .description('我方抓【当前回合数】数量的牌。（最多抓4张）', 'v4.4.0', 'v4')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/11/07/258999284/4c214784418f974b6b3fa294b415cdb4_8205569284186975732.png')
        .handle((_, event, ver) => {
            const { round, playerInfo: { talentTypeCnt }, cmds } = event;
            if (ver.lt('v4.4.0')) return cmds.getCard(Math.min(4, round));
            if (ver.lt('v4.7.0')) { cmds.getCard(Math.min(4, round - 1)); return { isValid: round > 1 } }
            if (round > 1) return cmds.getCard(Math.min(4, round - 1)).res;
            const cnt = ver.gte('v7.0.0') && talentTypeCnt >= 4 ? 2 : 1;
            cmds.getCard(cnt, { subtype: CARD_SUBTYPE.Talent, isFromPile: true });
            return { isValid: talentTypeCnt >= 2 }
        }),

    330006: () => card(314).name('裁定之时').since('v4.3.0').offline('v5').legend().costSame(0).costSame(1, 'v6.4.0')
        .description('【本回合中，敌方下次打出事件牌后：】赋予敌方手牌中所有事件牌【sts208】。；【本回合中，敌方[舍弃]手牌后：】将敌方手牌中2张[当前元素骰费用]最高的卡牌置入牌组底。')
        .description('本回合中，对方牌手打出的3张「事件牌」无效。', 'v6.4.0', 'v5')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/12/258999284/9ed8846c18cdf85e9b451a702d91c6e8_6360061723145748301.png')
        .handle(() => ({ statusOppo: 300003 })),

    330007: () => card(346).name('抗争之日·碎梦之时').since('v4.5.0').offline('v4').legend().costSame(0).canSelectHero(1)
        .description('本回合中，目标我方角色受到的伤害-1。（最多生效4次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/035d9f63a863e8ad26cb6ecf62725411_2229767666746467527.png')
        .handle(() => ({ status: 300004 })),

    330008: () => card(392).name('旧日鏖战').since('v4.7.0').offline('v3').legend().costSame(0)
        .description('敌方出战角色失去1点[充能]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/e09e62a684575d632c731f3725280df2_7385957084481452662.png')
        .handle((_, { eheros, cmds }) => (cmds.getEnergy(-1, { isOppo: true }), { isValid: !!eheros.getFront().energy })),

    330009: () => card(419).name('赦免宣告').since('v5.0.0').offline('v5').legend().costSame(1).costSame(0, 'v5.8.0').canSelectHero(1)
        .description('治疗目标角色2点。；目标角色免疫冻结、眩晕、石化等无法使用技能的效果，并且该角色为「出战角色」时不会因效果而切换，持续2个回合。')
        .description('本回合中，目标角色免疫冻结、眩晕、石化等无法使用技能的效果，并且该角色为「出战角色」时不会因效果而切换。', 'v5.8.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/08/24/258999284/76e84615db9526436d399c79aaa9d47a_2755116418615718064.png')
        .handle((_, { cmds }, ver) => ((ver.gte('v5.8.0') || ver.isOffline) && cmds.heal(2), { status: 300005 })),

    330010: () => card(451).name('归火圣夜巡礼').since('v5.3.0').legend().costSame(0)
        .description('在双方场上生成【crd300006】，然后我方场上的【crd300006】的「斗志」+1。（【crd300006】会将各自阵营对对方造成的伤害记录为「斗志」，每回合行动阶段开始时「斗志」较高的一方会清空「斗志」，使当前出战角色在本回合中造成的伤害+1。）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/12/30/258999284/d672bab118d384d06e9422e74c47b50b_903174325403791558.png')
        .handle((_, event) => {
            const { supports, esupports } = event;
            const spt = supports.get(300006);
            return {
                support: isCdt(!spt, [[300006, 1]]),
                supportOppo: isCdt(!esupports.has(300006), 300006),
                exec: () => spt?.addUseCnt(),
            }
        }),

    330011: () => card(487).name('为「死」而战').since('v5.7.0').legend().costSame(1)
        .description('抓1张牌。；【我方场上每存在一个被击倒的角色：】我方剩余全体角色+2最大生命上限。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/16/258999284/9393e9b5eadd20f43a05543d415a631d_8559164828680161887.png')
        .handle((_, event) => {
            const { cmds, heros } = event;
            cmds.getCard(1);
            const death = heros.allHidxs({ isDie: true }).length;
            if (death > 0) cmds.addMaxHp(2 * death, heros.allHidxs());
        }),

    330012: () => card(541).name('「沙中遗事」').since('v6.2.0').legend().costSame(0)
        .description('[挑选]一项：；将敌方1张[当前元素骰费用]最高的手牌置于牌组底。；或；将我方所有手牌置于牌组底，然后抓相同数量+1张手牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/01/258999284/fed75202c9f5e3db571baa83ccd17632_6952420244278365959.png')
        .handle((_, { cmds }) => cmds.pickCard(2, CMD_MODE.UseCard, { card: [300008, 300009] })),

    330013: () => card(594).name('另一侧的霜月').since('v6.6.0').legend().costSame(0)
        .description('【打出及每个行动阶段开始时：】赋予我方随机1张手牌【sts202】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/05/16/258999284/210d3243cbca423bc2c7a6e34f901570_7184968947154521709.png')
        .handle(() => ({ status: [202, 300010] })),

    330014: () => card(629).name('三月重临').since('v7.1.0').legend().costSame(3)
        .description('[舍弃]3张[当前元素骰费用]最高的手牌。；下个回合开始时，治疗我方场上所有角色3点。；下下个回合开始时，将所[舍弃]的3张牌加入手牌，并赋予这些牌3层【sts202】。')
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6ab3168d/a752159b5296d9eb6332ddcc99cbf451.png')
        .handle((_, event) => {
            const { cmds, hcards } = event;
            cmds.getStatus(300011)
                .discard({ cnt: 3, mode: CMD_MODE.HighHandCard })
                .callback((cmds, cards) => cmds.getStatus([[300012, ...cards!.map(c => c.id)]]));
            return { isValid: hcards.length > 3 }
        }),

    330015: () => card(637).name('浮槃之歌').since('v7.2.0').legend().costSame(2)
        .description('我方队伍中存在3种不同元素类型的角色时才可打出，将我方3个元素骰转换为[万能元素骰]，本局游戏中我方【投掷阶段：】总是投出3个[万能元素骰]。；【我方引发元素反应时：】造成的伤害+1。（每回合3次）；【我方引发元素反应后：】治疗我方受伤最多角色1点。（每回合3次）')
        .description('我方队伍中存在3种不同元素类型的角色时才可打出，将我方3个元素骰转换为[万能元素骰]，本局游戏中我方【投掷阶段：】总是投出3个[万能元素骰]。【我方引发元素反应时：】造成的伤害+1。【我方引发元素反应后：】治疗我方受伤最多角色1点。', 'v7.3.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/11/02/258999284/6c1634ce076857a5f44c85c09e9ae96f_1221781969215032981.png')
        .handle((_, event) => {
            const { cmds, heros } = event;
            cmds.changeDice({ cnt: 3 }).getStatus(330016);
            return { isValid: new Set(heros.map(h => h.element)).size == 3 }
        }),

    331004: () => elTransfiguration(566, ELEMENT_TYPE.Cryo, ELEMENT_TYPE.Electro, '超导', 4).since('v6.4.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/1ef8f9f7beddb1d78b85973c9152c542_355237337020077720.png'),

    331005: () => elTransfiguration(567, ELEMENT_TYPE.Hydro, ELEMENT_TYPE.Pyro, '蒸发', 5).since('v6.4.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/2a067c791015b110950ee8f14bc63ddf_2851212168686619998.png'),

    331006: () => elTransfiguration(579, ELEMENT_TYPE.Hydro, ELEMENT_TYPE.Dendro, ['绽放', '绽放或月绽放'], 6).since('v6.5.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/5ced1b4b1e89eecdf056d75e4da83f67_3327557449895811907.png'),

    331007: () => elTransfiguration(580, ELEMENT_TYPE.Pyro, ELEMENT_TYPE.Geo, ['火岩', '结晶（火）'], 7).since('v6.5.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/5d480884a12c541a1b29844f5ffa67c3_5625649056324702367.png'),

    331008: () => elTransfiguration(592, ELEMENT_TYPE.Cryo, ELEMENT_TYPE.Dendro, ['冰草'], 8).since('v6.6.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/05/18/258999284/045ed8ea0d64fb53d38532ac51a151f4_5272737309960706190.png'),

    331009: () => elTransfiguration(593, ELEMENT_TYPE.Electro, ELEMENT_TYPE.Anemo, ['雷风', '扩散（雷）'], 9).since('v6.6.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/05/16/258999284/6f7396e1935d6961de8485127de467f7_6902424310604650469.png'),

    331010: () => elTransfiguration(603, ELEMENT_TYPE.Hydro, ELEMENT_TYPE.Anemo, ['水风', '扩散（水）'], 10).since('v6.7.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/06/29/258999284/dab85d2865be9e6c4ddd0a2d33891e44_4322609779391106549.png'),

    331011: () => elTransfiguration(604, ELEMENT_TYPE.Electro, ELEMENT_TYPE.Dendro, ['雷草', '激化'], 11).since('v6.7.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/06/27/258999284/a8a41a1bd3afb46853c6c9731760b69e_8698128922575970142.png'),

    331012: () => elTransfiguration(628, ELEMENT_TYPE.Electro, ELEMENT_TYPE.Pyro, '超载', 12).since('v7.1.0')
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6ab3168d/1c5aa6e3c96e88299a45f9fbff127b76.png'),

    331013: () => elTransfiguration(636, ELEMENT_TYPE.Pyro, ELEMENT_TYPE.Dendro, '燃烧', 13).since('v7.2.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/11/03/258999284/505228bc154a8206a7733d781f804fdf_2860863682384504132.png'),

    331014: () => elTransfiguration(641, ELEMENT_TYPE.Hydro, ELEMENT_TYPE.Cryo, '冻结', 14).since('v7.3.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/12/15/258999284/a31b7bdefe77bc9a3f79e6e11c9592e1_652496513202884827.png'),

    331015: () => elTransfiguration(652, ELEMENT_TYPE.Pyro, ELEMENT_TYPE.Cryo, '融化', 15).since('v7.4.0')
        .src('#'),

    331101: () => elCard(223, ELEMENT_TYPE.Cryo)
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/3c2290805dd2554703ca4c5be3ae6d8a_7656625119620764962.png'),

    331102: () => card(224).name('元素共鸣：粉碎之冰').offline('v1').resonance().costCryo(1)
        .description('本回合中，我方当前出战角色下一次造成的伤害+2。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/75833613/4bbbf27e898aeace567039c5c2bb2a7c_4533106343661611310.png')
        .handle((_, { hidx }) => ({ status: 303112, hidxs: hidx })),

    331201: () => elCard(225, ELEMENT_TYPE.Hydro)
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75833613/4111a176d3936db8220047ff52e37c40_264497451263620555.png'),

    331202: () => card(226).name('元素共鸣：愈疗之水').offline('v1').resonance().costHydro(1)
        .description('治疗我方出战角色2点。然后，治疗我方所有后台角色1点。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75833613/2735fa558713779ca2f925701643157a_7412042337637299588.png')
        .handle((_, event) => {
            const { heros, hero, cmds } = event;
            cmds.heal(2, { hidxs: hero.hidx }).heal(1, { hidxs: heros.getBackHidxs() });
            return { isValid: heros.hasHurt }
        }),

    331301: () => elCard(227, ELEMENT_TYPE.Pyro)
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75833613/a37ec2ccbb719551f14586a51609a049_6190862804933467057.png'),

    331302: () => card(228).name('元素共鸣：热诚之火').offline('v1').resonance().costPyro(1)
        .description('本回合中，我方当前出战角色下一次引发[火元素相关反应]时，造成的伤害+3。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75833613/82515ce0a16de7f3fba6e02232545230_5475039957819136120.png')
        .handle((_, { hidx }) => ({ status: 303132, hidxs: hidx })),

    331401: () => elCard(229, ELEMENT_TYPE.Electro)
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75833613/d7a7653168cd80943a50578aa1251f7a_1527724411934371635.png'),

    331402: () => card(230).name('元素共鸣：强能之雷').offline('v1').resonance().costElectro(1)
        .description('我方出战角色和下一名充能未满的角色获得1点[充能]。')
        .description('我方一名充能未满的角色获得1点[充能]。（出战角色优先）', 'v5.5.0', 'v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75833613/24c0eec5aa696696abeacd2a9ab2e443_2548840222933909920.png')
        .handle((_, event, ver) => {
            const { heros, hero, cmds } = event;
            const hidxs: number[] = [];
            for (const chidx of (ver.lt('v5.5.0') ? heros.allHidxs() : heros.getBackHidxs())) {
                const chero = heros[chidx];
                if (!chero.isFullEnergy) {
                    hidxs.push(chidx);
                    break;
                }
            }
            if (ver.gte('v5.5.0') && !hero.isFullEnergy) hidxs.unshift(hero.hidx);
            cmds.getEnergy(1, { hidxs });
            return { isValid: hidxs.length > 0 }
        }),

    331501: () => elCard(231, ELEMENT_TYPE.Anemo)
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75833613/f3fdbb9e308bfd69c04aa4e6681ad71d_7543590216853591638.png'),

    331502: () => card(232).name('元素共鸣：迅捷之风').offline('v1').resonance().costAnemo(1)
        .description('【我方下次执行「切换角色」行动时：】将此次切换视为「[快速行动]」而非「[战斗行动]」，并且少花费1个元素骰。；我方下次触发扩散反应时对目标以外的所有敌方角色造成的伤害+1。')
        .description('切换到目标角色，并生成1点[万能元素骰]。', 'v5.5.0', 'v1').canSelectHero(1, 'v5.5.0', 'v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75833613/707f537df32de90d61b3ac8e8dcd4daf_7351067372939949818.png')
        .handle((_, event, ver) => {
            if (ver.lt('v5.5.0')) {
                const { heros, selectHeros: [hidx], cmds } = event;
                cmds.switchTo(hidx).getDice(1, { element: DICE_COST_TYPE.Omni });
                return { canSelectHero: heros.map(h => !h.isFront && h.hp > 0), notPreview: true }
            }
            return { status: [303133, 303134, 303136] }
        }),

    331601: () => elCard(233, ELEMENT_TYPE.Geo)
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75833613/cdd36a350467dd02ab79a4c49f07ba7f_4199152511760822055.png'),

    331602: () => card(234).name('元素共鸣：坚定之岩').offline('v1').resonance().costGeo(1)
        .description('为我方出战角色提供3点[护盾]。')
        .description('本回合中，我方角色下一次造成[岩元素伤害]后：如果我方存在提供[护盾]的出战状态，则为一个此类出战状态补充3点[护盾]。', 'v5.5.0', 'v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75833613/504be5406c58bbc3e269ceb8780eaa54_8358329092517997158.png')
        .handle(() => ({ status: 303162 })),

    331701: () => elCard(235, ELEMENT_TYPE.Dendro)
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75833613/f6109c65a24602b1ad921d5bd5f94d97_2028353267602639806.png'),

    331702: () => card(236).name('元素共鸣：蔓生之草').offline('v1').resonance().costDendro(1)
        .description('若我方场上存在【smn115】/【sts116】或【smn112082】/【sts117】，则对对方出战角色造成1点[火元素伤害]/[水元素伤害]/[雷元素伤害]。')
        .description('本回合中，我方角色下一次引发元素反应时，造成的伤害+2。；使我方场上的「【smn115】」、「【sts116】」和「【sts117】」[可用次数]+1。', 'v5.5.0', 'v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75833613/af52f6c4f7f85bb3d3242778dc257c5c_1159043703701983776.png')
        .handle((_, event, ver) => {
            const { combatStatus, summons, cmds } = event;
            if (ver.lt('v5.5.0')) {
                cmds.addUseCnt({ summon: 115, ignoreMax: true });
                return {
                    status: 303172,
                    exec: () => {
                        combatStatus.get(116)?.addUseCnt(true);
                        combatStatus.get(117)?.addUseCnt(true);
                    }
                }
            }
            if (combatStatus.has(116) || summons.has(112082)) cmds.attack(1, DAMAGE_TYPE.Hydro, { isOrder: true });
            if (combatStatus.has(117)) cmds.attack(1, DAMAGE_TYPE.Electro, { isOrder: true });
            if (summons.has(115)) cmds.attack(1, DAMAGE_TYPE.Pyro, { isOrder: true });
            return { isValid: cmds.notEmpty, notPreview: true }
        }),

    331721: () => card(581).name('月兆·满辉').since('v6.5.0').resonance().costSame(0)
        .description('赋予我方随机1张手牌以及牌组顶的卡牌【sts202】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/a51f7808cabe0721c2a6e2e0e4836d52_6900755572655899243.png')
        .handle((_, { cmds }) => cmds.getStatus(202).getStatus(202, { mode: CMD_MODE.TopPileCard })),

    331801: () => card(237).name('风与自由').since('v3.7.0').offline('v2').costSame(0).costSame(1, 'v4.3.0')
        .tag(CARD_TAG.LocalResonance, CARD_TAG.Mondstadt)
        .description('【本回合中，我方角色使用技能后：】将下一个我方后台角色切换到场上。')
        .description('【本回合中，轮到我方行动期间有对方角色被击倒时：】本次行动结束后，我方可以再连续行动一次。；【[可用次数]：1】', 'v4.1.0')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/23/1694811/5a34fd4bfa32edfe062f0f6eb76106f4_4397297165227014906.png')
        .handle((_, { heros }, ver) => ({ isValid: (ver.lt('v4.1.0') && !ver.isOffline) || heros.allHidxs().length > 1, status: 303181 })),

    331802: () => card(238).name('岩与契约').since('v3.7.0').offline('v2').costAny(3)
        .tag(CARD_TAG.LocalResonance, CARD_TAG.Liyue)
        .description('【下回合行动阶段开始时：】生成3点[万能元素骰]，并抓1张牌。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/23/1694811/7ffbf85a7089e25fc48f6a48826e1fa4_183114830191275147.png')
        .handle(() => ({ status: 303182 })),

    331803: () => card(239).name('雷与永恒').since('v3.7.0').offline('v3').costSame(0)
        .tag(CARD_TAG.LocalResonance, CARD_TAG.Inazuma)
        .description('将我方所有元素骰转换为[万能元素骰]。')
        .description('将我方所有元素骰转换为当前出战角色的元素。', 'v4.0.0')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/23/1694811/760c101ed6ef3b500a830ae430458d89_4230653799114143139.png')
        .handle((_, { cmds }, ver) => cmds.changeDice({ isFront: ver.lt('v4.0.0') })),

    331804: () => card(240).name('草与智慧').since('v3.7.0').offline('v4').costSame(1)
        .tag(CARD_TAG.LocalResonance, CARD_TAG.Sumeru)
        .description('抓1张牌。然后，选择任意手牌替换。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/23/1694811/1c656067801c6beb53803faefedd0a47_7333316108362576471.png')
        .handle((_, { cmds }) => cmds.getCard(1).changeCard()),

    331805: () => card(393).name('水与正义').since('v4.7.0').offline('v5').costAny(2)
        .tag(CARD_TAG.LocalResonance, CARD_TAG.Fontaine)
        .description('平均分配我方未被击倒的角色的生命值，然后治疗所有我方角色1点。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/e4ef932872a23852c3c2a7912e5f7d77_449791480408929176.png')
        .handle((_, event) => {
            const { heros, hero, cmds } = event;
            const hidxs = heros.allHidxs();
            if (hidxs.length > 1) {
                const allHp = heros.reduce((a, c) => c.hp > 0 ? a + c.hp : a, 0);
                const baseHp = Math.floor(allHp / hidxs.length);
                const fhps = Array.from({ length: heros.length }, (_, hpi) => heros[hpi].hp > 0 ? baseHp : -1);
                let restHp = allHp - baseHp * hidxs.length;
                for (let i = 0; i < heros.length; ++i) {
                    const hi = (hero.hidx + i) % heros.length;
                    if (fhps[hi] == -1) continue;
                    if (restHp-- <= 0) break;
                    ++fhps[hi];
                }
                for (let i = 0; i < heros.length; ++i) {
                    if (fhps[i] == -1) continue;
                    const chp = fhps[i] - heros[i].hp;
                    if (chp == 0) continue;
                    const isOppo = chp > 0;
                    const cnt = Math.abs(chp);
                    if (isOppo) cmds.heal(cnt, { hidxs: i, notPreHeal: true });
                    else cmds.attack(cnt, DAMAGE_TYPE.Pierce, { hidxs: i, isOppo });
                }
            }
            cmds.heal(1, { hidxs, isOrder: true });
        }),

    331806: () => card(489).name('火与战争').since('v5.7.0').costSame(1).canSelectHero(1)
        .tag(CARD_TAG.LocalResonance, CARD_TAG.Natlan)
        .description('选一个我方角色，使其附属「重燃」为1的【sts303240】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/16/258999284/884a6c5256fdf570dafe5adc5c0eb9b1_6127011854622496025.png')
        .handle(() => ({ status: 303240 })),

    331807: () => card(582).name('月与故乡').since('v6.5.0').costSame(0)
        .tag(CARD_TAG.LocalResonance, CARD_TAG.Nodkrai)
        .description('【本回合内我方打出下张卡牌后：】在下个回合开始时，创建1张所打出的卡牌加入手牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/160c35eee3bc9cf971670675a36f56a4_4178694185384672747.png')
        .handle(() => ({ status: 303183 })),

    332001: () => card(241).name('最好的伙伴！').offline('v1').event().costAny(2)
        .description('将所花费的元素骰转换为2个[万能元素骰]。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/3fc6d26bb7b306296834c0b14abd4bc6_3989407061293772527.png')
        .handle((_, { cmds }) => cmds.getDice(2, { element: DICE_COST_TYPE.Omni })),

    332002: () => card(242).name('换班时间').offline('v1').event().costSame(0)
        .description('【我方下次执行「切换角色」行动时：】少花费1个元素骰。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/c512c490a548f8322503c59c9d87c89a_5960770686347735037.png')
        .handle((_, { heros }) => ({ isValid: heros.allHidxs().length > 1, status: 303202 })),

    332003: () => card(243).name('一掷乾坤').offline('v1').event().costSame(0)
        .description('选择任意元素骰【重投】，可重投2次。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/524d3e5c5e6f3fad28a931abd9c7bb92_2495658906309226331.png')
        .handle((_, { cmds }) => cmds.reroll(2)),

    332004: () => card(244).name('运筹帷幄').offline('v1').event().costSame(1)
        .description('抓2张牌。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/88a4ec8b97063fad015a9112ee352a88_3657371852718944273.png')
        .handle((_, { cmds }) => cmds.getCard(2)),

    332005: () => card(245).name('本大爷还没有输！').offline('v1').event().costSame(0)
        .description('【本回合有我方角色被击倒，才能打出：】生成1个[万能元素骰]，我方当前出战角色获得1点[充能]。（每回合中，最多只能打出1张此牌）')
        .description('【本回合有我方角色被击倒，才能打出：】生成1个[万能元素骰]，我方当前出战角色获得1点[充能]。', 'v4.0.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/a1ae1067afcf9899a958c166b7b32fa0_5333005492197066238.png')
        .handle((_, event, ver) => {
            const { heros, combatStatus, cmds } = event;
            cmds.getDice(1, { element: DICE_COST_TYPE.Omni }).getEnergy(1);
            return {
                isValid: (ver.lt('v4.0.0') || !combatStatus.has(303205)) && heros.hasDeadThisTurn,
                status: isCdt(ver.gte('v4.0.0'), 303205),
                notPreview: true,
            }
        }),

    332006: () => card(246).name('交给我吧！').offline('v1').event().costSame(0)
        .description('【我方下次执行「切换角色」行动时：】将此次切换视为「[快速行动]」而非「[战斗行动]」。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/182f87b4ad80bc18e051098c8d73ba98_7868509334361476394.png')
        .handle((_, { heros }) => ({ isValid: heros.allHidxs().length > 1, status: 303206 })),

    332007: () => card(247).name('鹤归之时').offline('v1').event().costSame(1)
        .description('【我方下一次使用技能后：】将下一个我方后台角色切换到场上。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/4b9215f7e25ed9581698b45f67164395_8716418184979886737.png')
        .handle((_, { heros }) => ({ isValid: heros.allHidxs().length > 1, status: 303207 })),

    332008: () => card(248).name('星天之兆').offline('v1').event().costAny(2)
        .description('我方当前出战角色【获得1点[充能]】。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/e6e557f4dd2762ecb727e14c66bafb57_828613557415004800.png')
        .handle((_, event) => {
            const { hero, cmds } = event;
            cmds.getEnergy(1);
            return { isValid: !hero.isFullEnergy }
        }),

    332009: () => card(249).name('白垩之术').offline('v1').event().costSame(1)
        .description('从最多2个我方后台角色身上，转移1点[充能]到我方出战角色。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/567c17051137fdd9e5c981ea584df298_4305321690584111415.png')
        .handle((_, event) => {
            const { heros, hero, cmds } = event;
            let getEnergy = 0;
            for (const hidx of heros.getBackHidxs()) {
                const h = heros[hidx];
                if (getEnergy >= 2 || getEnergy + hero.energy == hero.maxEnergy) break;
                if (h.energy == 0) continue;
                cmds.getEnergy(-1, { hidxs: hidx });
                ++getEnergy;
            }
            if (cmds.notEmpty) cmds.getEnergy(cmds.length, { hidxs: hero.hidx });
            return { isValid: !hero.isFullEnergy && cmds.notEmpty }
        }),

    332010: () => card(250).name('诸武精通').offline('v2').event().costSame(0).canSelectHero(2)
        .description('将一个装备在我方角色的「武器」装备牌，转移给另一个武器类型相同的我方角色，并重置其效果的「每回合」次数限制。')
        .description('将一个装备在我方角色的「武器」装备牌，转移给另一个武器类型相同的我方角色。', 'v4.1.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75833613/05625ae4eed490d0958191d8022174cd_5288127036517503589.png')
        .handle((_, event, ver) => {
            const { heros, selectHeros, cmds } = event;
            const selectCnt = selectHeros.length;
            let canSelectHero: boolean[] = heros.map(() => false);
            if (selectCnt == 0) {
                canSelectHero = heros.map(h => h.weaponSlot != null);
            } else if (selectCnt == 1) {
                const selectHero = heros[selectHeros[0]];
                canSelectHero = heros.map(h => h.weaponType == selectHero?.weaponType && h.hp > 0);
            }
            return {
                canSelectHero,
                exec: () => {
                    const [fromHeroIdx, toHeroIdx] = selectHeros;
                    const fromHero = heros[fromHeroIdx];
                    const fromWeapon = fromHero?.weaponSlot;
                    if (fromWeapon) {
                        fromHero.weaponSlot = null;
                        if (ver.gte('v4.1.0') || ver.isOffline) fromWeapon.reset(fromWeapon);
                        cmds.equip(toHeroIdx, fromWeapon);
                    }
                }
            }
        }),

    332011: () => card(251).name('神宝迁宫祝词').offline('v1').event().costSame(0).canSelectHero(2)
        .description('将一个装备在我方角色的「圣遗物」装备牌，转移给另一个我方角色，并重置其效果的「每回合」次数限制。')
        .description('将一个装备在我方角色的「圣遗物」装备牌，转移给另一个我方角色。', 'v4.1.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/a67aefe7f7473b2bc9f602917bad9c5f_6329604065139808609.png')
        .handle((_, event, ver) => {
            const { heros, selectHeros, cmds } = event;
            const selectCnt = selectHeros.length;
            return {
                canSelectHero: selectCnt == 0 ? heros.map(h => h.relicSlot != null) : heros.map(h => h.hp > 0),
                exec: () => {
                    const [fromHeroIdx, toHeroIdx] = selectHeros;
                    const fromHero = heros[fromHeroIdx];
                    const fromRelic = fromHero?.relicSlot;
                    if (fromRelic) {
                        fromHero.relicSlot = null;
                        if (ver.gte('v4.1.0')) fromRelic.reset(fromRelic);
                        cmds.equip(toHeroIdx, fromRelic);
                    }
                }
            }
        }),

    332012: () => card(252).name('快快缝补术').offline('v1').event().costSame(1).canSelectSummon(1)
        .description('选择一个我方「召唤物」，使其[可用次数]+1。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/1ede638fa4bb08aef24d03edf5c5d1d9_6232288201967488424.png')
        .handle((_, event) => {
            const { selectSummon, cmds } = event;
            cmds.addUseCnt({ summon: selectSummon, ignoreMax: true });
        }),

    332013: () => card(253).name('送你一程').offline('v1').event().costAny(2, 'vlatest', 'v3.7.0', 'v1').costSame(2, 'v6.4.0').canSelectSummon(0)
        .description('选择一个敌方「召唤物」，使其[可用次数]-2。')
        .description('选择一个敌方「召唤物」，将其消灭。', 'v3.7.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75833613/c0c1b91fe602e0d29159e8ae5effe537_7465992504913868183.png')
        .handle((_, event, ver) => ({
            exec: () => {
                const { esummons, selectSummon } = event;
                const selectSmn = esummons[selectSummon];
                if (ver.lt('v3.7.0') && !ver.isOffline) selectSmn?.dispose();
                else selectSmn?.minusUseCnt(2);
            }
        })),

    332014: () => card(254).name('护法之誓').offline('v2').event().costSame(4)
        .description('消灭所有「召唤物」。（不分敌我！）')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75833613/9df79dcb5f6faeed4d1f1b286dcaba76_1426047687046512159.png')
        .handle((_, event) => ({
            exec: () => {
                const { summons, esummons } = event;
                summons.forEach(smn => smn.dispose());
                esummons.forEach(smn => smn.dispose());
            }
        })),

    332015: () => card(255).name('深渊的呼唤').offline('v3').costSame(2)
        .tag(CARD_TAG.LocalResonance, CARD_TAG.Monster)
        .description('召唤一个随机「丘丘人」召唤物！').explain('smn303211', 'smn303212', 'smn303213', 'smn303214')
        .description('召唤一个随机「丘丘人」召唤物！；从‹1冰›/‹2水›/‹3火›/‹4雷›中声明两种元素，由对方选择其中一种作为「丘丘人」的元素类型。', 'v3')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75833613/011610bb3aedb5dddfa1db1322c0fd60_7383120485374723900.png')
        .handle((_, event) => {
            const { summons, random, cmds } = event;
            if (summons.length == MAX_SUMMON_COUNT) return { isValid: false }
            const smnIds = [303211, 303212, 303213, 303214].filter(sid => !summons.has(sid));
            return { exec: () => cmds.getSummon(random(smnIds)), notPreview: true }
        }),

    332016: () => card(256).name('愚人众的阴谋').since('v3.7.0').offline('v3').costSame(2)
        .tag(CARD_TAG.LocalResonance, CARD_TAG.Fatui).explain('sts303216', 'sts303217', 'sts303218', 'sts303219')
        .description('在对方场上，生成1个随机类型的「愚人众伏兵」。')
        .description('在对方场上，生成1个随机类型的「愚人众伏兵」。；从‹1冰›/‹2水›/‹3火›/‹4雷›中声明两种元素，由对方选择其中一种作为「愚人众伏兵」的元素类型。', 'v3')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/388f7b09c6abb51bf35cdf5799b20371_5031929258147413659.png')
        .handle((_, event) => {
            const { eCombatStatus, random, cmds } = event;
            const stsIds = [303216, 303217, 303218, 303219].filter(sid => !eCombatStatus.has(sid));
            if (stsIds.length == 0) stsIds.push(303216, 303217, 303218, 303219);
            return { exec: () => cmds.getStatus(random(stsIds), { isOppo: true }) }
        }),

    332017: () => card(257).name('下落斩').since('v3.7.0').offline('v3').event(true).costSame(3).canSelectHero(1)
        .description('[战斗行动]：切换到目标角色，然后该角色进行「普通攻击」。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/20/1694811/a3aa3a8c13499a0c999fc765c4a0623d_2838069371786460200.png')
        .handle((_, event) => {
            const { heros, selectHeros: [hidx], cmds } = event;
            cmds.switchTo(hidx).useSkill({ skillType: SKILL_TYPE.Normal });
            const canSelectHero = heros.map(h => !h.isFront && h.hp > 0 && !h.heroStatus.has(STATUS_TYPE.NonAction));
            return { canSelectHero, notPreview: true }
        }),

    332018: () => card(258).name('重攻击').since('v3.7.0').offline('v2').event().costSame(1)
        .description('本回合中，当前我方出战角色下次「普通攻击」造成的伤害+1。；【此次「普通攻击」为[重击]时：】伤害额外+1。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/20/1694811/563473c5f59960d334e2105c1571a982_2028527927557315162.png')
        .handle((_, { hidx }) => ({ status: 303220, hidxs: hidx })),

    332019: () => card(259).name('温妮莎传奇').since('v3.7.0').offline('v3').event().costSame(3)
        .description('生成4个不同类型的基础元素骰。')
        .description('生成4个元素骰。', 'v3')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/20/1694811/e8473742fd9e3966ccba393f52a1915a_7280949762836305617.png')
        .handle((_, { cmds }) => cmds.getDice(4, { mode: CMD_MODE.Random })),

    332020: () => card(260).name('永远的友谊').since('v3.7.0').offline('v2').event().costSame(2)
        .description('牌数小于4的牌手抓牌，直到手牌数各为4张。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/31/183046623/d5a778eb85b98892156d269044c54147_5022722922597227063.png')
        .handle((_, event) => {
            const { cmds, hcardsCnt, ehcardsCnt } = event;
            cmds.getCard(4, { until: true }).getCard(4, { isOppo: true, until: true });
            return { isValid: hcardsCnt < 5 || ehcardsCnt < 4 }
        }),

    332021: () => card(261).name('大梦的曲调').since('v3.8.0').offline('v3').event().costSame(0)
        .description('【我方下次打出「武器」或「圣遗物」手牌时：】少花费1个元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/07/14/183046623/ebb47b7bd7d4929bbddae2179d46bc28_2360293196273396029.png')
        .handle(() => ({ status: 302021 })),

    332022: () => card(262).name('藏锋何处').since('v4.0.0').offline('v3').event().costSame(0).canSelectHero(1)
        .description('将一个我方角色所装备的「武器」返回手牌。；【本回合中，我方下一次打出「武器」手牌时：】少花费2个元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/08/12/203927054/888e75a6b80b0f407683eb2af7d25882_7417759921565488584.png')
        .handle((_, event) => {
            const { hero, heros, cmds } = event;
            cmds.getCard(1, { card: hero.weaponSlot?.id });
            return {
                status: 303222,
                canSelectHero: heros.map(h => h.weaponSlot != null),
                exec: () => { hero.weaponSlot = null },
            }
        }),

    332023: () => card(263).name('拳力斗技！').since('v4.1.0').offline('v2').event().costSame(0)
        .description('【我方至少剩余8个元素骰，且对方未宣布结束时，才能打出：】本回合中一位牌手先宣布结束时，未宣布结束的牌手抓2张牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/09/25/258999284/fa58de973ea4811ffe1812487dfb51c4_1089814927914226900.png')
        .handle((_, event) => {
            const { dicesCnt, ephase } = event;
            return { isValid: dicesCnt >= 8 && ephase <= PHASE.ACTION, status: 303223 }
        }),

    332024: () => card(264).name('琴音之诗').since('v4.2.0').offline('v4').event().costSame(0).canSelectHero(1)
        .description('将一个我方角色所装备的「圣遗物」返回手牌。；【本回合中，我方下一次打出「圣遗物」手牌时：】少花费1个元素骰。如果打出此牌前我方未打出过其他行动牌，则改为少花费2个元素骰。')
        .description('将一个我方角色所装备的「圣遗物」返回手牌。；【本回合中，我方下一次打出「圣遗物」手牌时：】少花费2个元素骰。', 'v4.8.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/11/07/258999284/4c4a398dfed6fe5486f64725f89bb76c_6509340727185201552.png')
        .handle((_, event, ver) => {
            const { hero, heros, playerInfo: { usedCardCnt }, cmds } = event;
            cmds.getCard(1, { card: hero.relicSlot?.id });
            return {
                status: ((ver.gte('v4.8.0') || ver.isOffline) && usedCardCnt) ? 303232 : 303224,
                canSelectHero: heros.map(h => h.relicSlot != null),
                exec: () => { hero.relicSlot = null },
            }
        }),

    332025: () => card(315).name('野猪公主').since('v4.3.0').offline('v5').event().costSame(0)
        .description('【本回合中，我方每有1张装备在角色身上的「装备牌」被弃置时：】获得1个[万能元素骰]。（最多获得2个）；（角色被击倒时弃置装备牌，或者覆盖装备「武器」「圣遗物」或「特技」，都可以触发此效果）')
        .description('【本回合中，我方每有1张装备在角色身上的「装备牌」被弃置时：】获得1个[万能元素骰]。（最多获得2个）；（角色被击倒时弃置装备牌，或者覆盖装备「武器」或「圣遗物」，都可以触发此效果）', 'v5.0.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/17/258999284/7721cfea320d981f2daa537b95bb7bc1_3900294074977500858.png')
        .handle(() => ({ status: 303225 })),

    332026: () => card(316).name('坍陷与契机').since('v4.3.0').offline('v4').event().costSame(0).costSame(1, 'v4.8.0')
        .description('【我方至少剩余8个元素骰，且对方未宣布结束时，才能打出：】本回合中，双方牌手进行「切换角色」行动时需要额外花费1个元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/17/258999284/312a021086d348d6e7fed96949b68b64_469348099361246418.png')
        .handle((_, event) => {
            const { dicesCnt, ephase } = event;
            const isValid = dicesCnt >= 8 && ephase <= PHASE.ACTION;
            return { isValid, status: 303226, statusOppo: 303226 };
        }),

    332027: () => card(317).name('浮烁的四叶印').since('v4.3.0').offline('v4').event().costSame(0).canSelectHero(1)
        .description('目标角色附属【sts303227】：每个回合的结束阶段，我方都切换到此角色。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/17/258999284/4845ea28326df1869e6385677b360722_5388810612366437595.png')
        .handle(() => ({ status: 303227 })),

    332028: () => card(331).name('机关铸成之链').since('v4.4.0').offline('v5').event().costSame(1).costSame(0, 'v6.3.0').canSelectHero(1, 'v6.3.0')
        .description('对我方「出战角色」造成1点[物理伤害]。从牌组中随机抽取1张「圣遗物」牌。')
        .description('对我方「出战角色」造成1点[物理伤害]。从我方牌库底展示卡牌，直到出现1张「圣遗物」牌为止，将这张「圣遗物」牌加入手牌，然后将你的牌库洗牌。', 'v5')
        .description('【目标我方角色每次受到伤害或治疗后：】累积1点「备战度」（最多累积2点）。；【我方打出原本费用不多于「备战度」的「武器」或「圣遗物」时:】移除所有「备战度」，以免费打出该牌。', 'v6.3.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/27/258999284/51fdd12cc46cba10a8454337b8c2de30_3419304185196056567.png')
        .handle((_, event, ver) => {
            if (ver.lt('v6.3.0') && !ver.isOffline) return { status: 303228 }
            event.cmds.attack(1, DAMAGE_TYPE.Physical, { isOppo: false }).getCard(1, { subtype: CARD_SUBTYPE.Relic, isFromPile: true });
        }),

    332029: () => card(332).name('净觉花').since('v4.4.0').offline('v5').event().costSame(0).canSelectSupport(1)
        .description('选择一张我方支援区的牌，将其弃置。然后，在我方手牌中随机生成2张支援牌。；【本回合中，我方下次打出支援牌时：】少花费1个元素骰。')
        .description('选择一张我方支援区的牌，将其弃置。然后，从我方牌库底展示卡牌，直到出现1张支援牌为止，将这张支援牌加入手牌，然后将你的牌库洗牌。', 'v5')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/27/258999284/ce12f855ad452ad6af08c0a4068ec8fb_3736050498099832800.png')
        .handle((_, event, ver) => ({
            status: isCdt(!ver.isOffline, 303229),
            exec: () => {
                const { supports, selectSupport, cmds } = event;
                if (ver.isOffline) cmds.getCard(1, { cardFilter: c => c.type == CARD_TYPE.Support, isFromPile: true });
                else cmds.getCard(2, { subtype: [CARD_SUBTYPE.Place, CARD_SUBTYPE.Ally, CARD_SUBTYPE.Item] });
                const [support] = supports.splice(selectSupport, 1);
                support.setUseCnt();
            }
        })),

    332030: () => card(347).name('可控性去危害化式定向爆破').since('v4.5.0').offline('v5').event().costSame(1)
        .description('【对方支援区和召唤物区的卡牌数量总和至少为4时，才能打出：】双方所有召唤物的[可用次数]-1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/2e859c0e0c52bfe566e2200bb70dae89_789491720602984153.png')
        .handle((_, event) => {
            const { esupports, summons, esummons } = event;
            return {
                isValid: esupports.length + esummons.length >= 4,
                exec: () => {
                    summons.forEach(smn => smn.minusUseCnt());
                    esummons.forEach(smn => smn.minusUseCnt());
                }
            }
        }),

    332031: () => card(360).name('海中寻宝').since('v4.6.0').event().costSame(2).costSame(1, 'v4.6.1')
        .description('生成6张【crd303230】，随机地置入我方牌库中。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/40001dfa11a6aa20be3de16e0c89d598_3587066228917552605.png')
        .handle((_, { cmds }) => cmds.addCard(6, 303230)),

    332032: () => magicCount(3, 394).since('v4.7.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/9c032dc20cdd269e79296d893806b112_7139893433421022691.png'),

    332036: () => card(405).name('「看到那小子挣钱…」').since('v4.8.0').event().costSame(0)
        .description('本回合中，对方每获得1个元素骰，如果你未宣布回合结束，则你生成1个[万能元素骰]\\；否则，生成1点[护盾]。；【[可用次数]：3】')
        .description('本回合中，每当对方获得2个元素骰，你就获得1个[万能元素骰]。（此效果提供的元素骰除外）', 'v6.3.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/def6430ab4786110ca59b7c0b5db74bb_6410535231278063665.png')
        .handle(() => ({ status: 303236 })),

    332037: () => card(406).name('噔噔！').since('v4.8.0').event().costSame(0)
        .description('对我方「出战角色」造成1点[物理伤害]。本回合的结束阶段时，抓1张牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/9d4fdc428069d3b7f538e56c8bf222d8_660249598222625991.png')
        .handle((_, { cmds }) => (cmds.attack(1, DAMAGE_TYPE.Physical, { isOppo: false }), { status: 303237 })),

    332039: () => card(418).name('龙伙伴的聚餐').since('v5.0.0').event().costSame(0).canSelectHero(1)
        .description('选择一个装备在我方角色的「特技」装备牌，使其[可用次数]+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/08/24/258999284/d6bc8f4595323b94a240d692f60e9587_6859675329237579153.png')
        .handle((_, event) => {
            const { hero, heros } = event;
            return {
                canSelectHero: heros.map(h => h.vehicleSlot != null && h.vehicleSlot[0].useCnt > -1),
                exec: () => { hero.vehicleSlot?.[0].addUseCnt() },
            }
        }),

    332040: () => card(430).name('镀金旅团的茶歇').since('v5.1.0').event().costSame(2)
        .description('如果我方存在相同元素类型的角色，则从3张「场地」中[挑选]1张加入手牌\\；；如果我方存在相同武器类型的角色，则从3张「道具」中[挑选]1张加入手牌\\；；如果我方存在相同所属势力的角色，则从3张「料理」中[挑选]1张加入手牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/04/258999284/d95d31b9e43e517d1044e7b6bfdea685_4585783706555955668.png')
        .handle((_, event) => {
            const { heros, cmds } = event;
            const hasSameElement = new Set(heros.map(h => h.element)).size < heros.length;
            const hasSameWeapon = new Set(heros.map(h => h.weaponType)).size < heros.length;
            const hasSameLocal = objToArr(heros.reduce((a, h) => (h.tags.forEach(t => a[t] = (a[t] ?? 0) + 1), a), {} as Record<HeroTag, number>)).some(([, n]) => n > 1);
            if (hasSameElement) cmds.pickCard(3, CMD_MODE.GetCard, { subtype: CARD_SUBTYPE.Place });
            if (hasSameWeapon) cmds.pickCard(3, CMD_MODE.GetCard, { subtype: CARD_SUBTYPE.Item });
            if (hasSameLocal) cmds.pickCard(3, CMD_MODE.GetCard, { subtype: CARD_SUBTYPE.Food });
            return { isValid: cmds.notEmpty }
        }),

    332041: () => card(442).name('强劲冲浪拍档！').since('v5.2.0').event(ver => ver.gte('v6.3.0')).costSame(0)
        .description('[战斗行动]：【双方场上至少存在合计2个「召唤物」时，才能打出，】随机触发我方和敌方各1个「召唤物」的「结束阶段」效果。')
        .description('【双方场上至少存在合计2个「召唤物」时，才能打出：】随机触发我方和敌方各1个「召唤物」的「结束阶段」效果。', 'v6.3.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/11/17/258999284/0a500a2d6316ffc96851715d545815da_8008891091384379637.png')
        .handle((_, event) => {
            const { summons, esummons, cmds } = event;
            return {
                isValid: summons.length + esummons.length >= 2,
                notPreview: true,
                exec: () => {
                    cmds.summonTrigger({ isRandom: true });
                    cmds.summonTrigger({ isRandom: true, isOppo: true });
                }
            }
        }),

    332042: () => card(452).name('燃素充盈').since('v5.3.0').event().costSame(0)
        .description('【本回合我方下次角色消耗「夜魂值」后：】该角色获得1点「夜魂值」。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/12/30/258999284/068e20b26575d73b69a1b0b9913bfad4_976865676378334660.png')
        .handle(() => ({ status: 303238 })),

    332043: () => card(459).name('小嵴锋龙！发现宝藏！').since('v5.4.0').event().costSame(1)
        .description('向双方牌组中放入2张【crd332042】，随后双方各抓2张牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/02/10/258999284/7f43e01235d3b59c48ac6d9ebd803748_5052551949082854888.png')
        .handle((_, { cmds }) => cmds.addCard(2, 332042, { isOppo: true }).addCard(2, 332042).getCard(2, { isOppo: true }).getCard(2)),

    332044: () => card(467).name('以极限之名').since('v5.5.0').event(ver => ver.gte('v7.3.0')).costSame(4)
        .description('[战斗行动]：交换双方手牌，然后手牌较少的一方抓牌直到手牌数等同于手牌多的一方。；对方手牌数量大于5时可用。')
        .description('交换双方手牌，然后手牌较少的一方抓牌直到手牌数等同于手牌多的一方。', 'v7.3.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/c1917b3cfd96b9d83152a52addf1b055_6925432845450862739.png')
        .handle((_, event, ver) => {
            const { hcardsCnt, ehcardsCnt, cmds } = event;
            const diff = hcardsCnt - ehcardsCnt;
            cmds.exchangeHandCards();
            if (diff != 0) cmds.getCard(Math.abs(diff), { isOppo: diff < 0 });
            return { isValid: ver.lt('v7.3.0') || ehcardsCnt > 5 }
        }),

    332045: () => card(475).name('困困冥想术').since('v5.6.0').event().costSame(1)
        .description('从随机3张特技牌中[挑选]1张。；我方下次打出不属于初始卡组的牌少花费2个元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/05/01/258999284/3d3f334c85d5170dc49b6bab0a26a3c9_2475960371644413525.png')
        .handle((_, { cmds }) => (cmds.pickCard(3, CMD_MODE.GetCard, { subtype: CARD_SUBTYPE.Vehicle }), { status: 303239 })),

    332046: () => card(488).name('飞行队出击！').since('v5.7.0').event().costAny(3)
        .description('随机[舍弃]至多2张[当前元素骰费用]最高的手牌，随后抓牌直至手牌中有4张牌。；【此牌在手牌被[舍弃]后：】抓1张牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/16/258999284/495fa2cc19ba2fa4ca9534c58a926b63_7007260530446437361.png')
        .handle((_, event, ver) => {
            const { cmds, source: isFromPile, trigger } = event;
            if (trigger == 'discard') {
                if (isFromPile == 1) return;
                cmds.getCard(1);
                return { triggers: trigger, notPreview: ver.gte('v6.1.0') }
            }
            cmds.discard({ cnt: 2, mode: CMD_MODE.HighHandCard, isRandom: true }).getCard(4, { until: true });
            return { notPreview: ver.gte('v6.1.0') }
        }),

    332048: () => card(490).name('健身的成果').since('v5.7.0').event().costSame(0).canSelectHero(1)
        .description('选一个我方角色，【我方其他角色[准备技能]时：】所选角色下次「元素战技」少花费1个元素骰。（至多触发2次，不可叠加）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/16/258999284/7f21964cbcee8b0a691c3084d53e145e_3386390197183606658.png')
        .handle(() => ({ status: 303241 })),

    332049: () => card(504).name('收获时间').since('v5.8.0').event().costSame(1)
        .description('从3张随机「料理」牌中[挑选]1张。；【结束阶段：】生成一张【crd332049】，随机置入我方牌组。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/27/258999284/85fe62dd5f8df51596a5c82cc9577ea4_622243239442081731.png')
        .handle((_, { cmds }) => (cmds.pickCard(3, CMD_MODE.GetCard, { subtype: CARD_SUBTYPE.Food }), { status: 303244 })),

    332050: () => card(505).name('很棒，哥们。').since('v5.8.0').event().costSame(1)
        .description('抓1张「特技」牌，下次打出「特技」牌后，生成1个[万能元素骰]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/f183a5af1052c200c29641865ab948a7_1117729196344946579.png')
        .handle((_, { cmds }) => (cmds.getCard(1, { subtype: CARD_SUBTYPE.Vehicle, isFromPile: true }), { status: 303243 })),

    332051: () => card(515).name('「邪龙」的苏醒').since('v6.0.0').event().costSame(2).simulanka()
        .description('召唤【smn303245】。；本场对局中，我方支援区每弃置1张卡牌，则【smn303245】可用次数+1〔（当前增加{desSptCnt,4}点）〕\\；我方召唤区每弃置1张卡牌，则【smn303245】效果量+1〔（当前增加{desSmnCnt,4}点）〕。（可叠加，最多叠加到4）')
        .description('召唤【smn303245】。；本场对局中，我方支援区每弃置1张卡牌，则【smn303245】可用次数+1〔（当前增加{desSptCnt,5}点）〕\\；我方召唤区每弃置1张卡牌，则【smn303245】效果量+1〔（当前增加{desSmnCnt,5}点）〕。（可叠加，最多叠加到5）', 'v6.2.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/09/08/258999284/9362e2d9730bee84d5b41850a1e0e9bd_5229484141013095084.png')
        .handle((_, event) => {
            const { playerInfo: { destroyedSummon, destroyedSupport } } = event;
            return { summon: [[303245, destroyedSummon, destroyedSupport]] }
        }),

    332052: () => card(516).name('旁白的注脚').since('v6.0.0').event().costSame(0).simulanka()
        .description('双方召唤【smn301028】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/09/08/258999284/d719f4dec1e3dcf7eb419bf155576658_4728073878915212465.png')
        .handle(() => ({ summon: 301028, summonOppo: 301028 })),

    332053: () => card(517).name('破碎之海').since('v6.3.0').event().costSame(1).simulanka().canSelectSupport(1)
        .description('选择一张我方支援区的牌，将其弃置。然后使我方所有[「希穆兰卡」召唤物]的可用次数和效果量+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/01/08/258999284/3b774e66b88442238ed109fdf4e0fe8c_7125634701232601605.png')
        .handle((_, event) => {
            const { supports, selectSupport, summons, execmds } = event;
            execmds.addUseCnt({ summon: summons.getSimulanka().map(s => s.entityId), ignoreMax: true });
            return {
                exec: () => {
                    supports.splice(selectSupport, 1);
                    summons.getSimulanka().forEach(smn => smn.addSimulankaEffect());
                }
            }
        }),

    332054: () => card(518).name('「魔女M的祝福」').since('v6.0.0').event().costSame(0).simulanka().canSelectSummon(1)
        .description('选择并弃置一个我方召唤物，将其可用次数转化为至多2个不同类型的基础元素骰，如果其可用次数不低于3，则额外治疗我方受伤最多的角色2点。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/09/08/258999284/e626ac407752d4fa0a807ef17ecf811f_6990712266027417127.png')
        .handle((_, event) => {
            const { summons, heros, selectSummon, cmds } = event;
            const { useCnt = 0 } = summons[selectSummon] ?? {};
            cmds.getDice(Math.min(2, useCnt), { mode: CMD_MODE.Random });
            const hidxs = heros.getMaxHurtHidxs();
            if (useCnt >= 3 && hidxs.length > 0) cmds.heal(2, { hidxs });
            return { exec: () => summons[selectSummon]?.dispose() }
        }),

    332055: () => card(519).name('「狂欢节奏」').since('v6.0.0').event().costAny(2)
        .description('抓2张牌，如果我方手牌中的「武器」牌或「圣遗物」牌数量大于1张，则各生成1个[万能元素骰]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/09/08/258999284/29884039a1099e488fce5b73cfe85953_5457989995233164404.png')
        .handle((_, event) => {
            const { pile, hcards, cmds } = event;
            cmds.getCard(2);
            const nhcards = [...hcards, ...pile.slice(0, 2)];
            let cnt = 0;
            if (nhcards.filter(c => c.hasSubtype(CARD_SUBTYPE.Weapon)).length > 1) ++cnt;
            if (nhcards.filter(c => c.hasSubtype(CARD_SUBTYPE.Relic)).length > 1) ++cnt;
            if (cnt > 0) cmds.getDice(cnt, { element: DICE_COST_TYPE.Omni });
        }),

    332056: () => card(531).name('祀珑在昔，灵锦歆诚').since('v6.1.0').event().costSame(1)
        .description('[冒险]1次。如果我方冒险经历不低于4，则改为对我方「出战角色」造成1点[物理伤害]，[冒险]2次。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/10/19/258999284/19f755738e765cd98343c74654f1cce8_5038695666985738596.png')
        .handle((_, event) => {
            const { cmds, adventureCnt } = event;
            if (adventureCnt >= 4) cmds.attack(1, DAMAGE_TYPE.Physical, { isOppo: false }).adventure();
            cmds.adventure();
        }),

    332057: () => card(542).name('水仙十字大冒险').since('v6.2.0').event().costSame(1)
        .description('如果我方存在相同元素类型的角色，则治疗我方受伤最多的角色1点\\；；如果我方存在相同武器类型的角色，抓1张牌\\；；如果我方存在相同所属势力的角色，则[冒险]1次。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/01/258999284/41c3b5ad9b673145d2a8650ec85f6b42_3014477109671435418.png')
        .handle((_, event) => {
            const { heros, cmds } = event;
            const hasSameElement = new Set(heros.map(h => h.element)).size < heros.length;
            const hasSameWeapon = new Set(heros.map(h => h.weaponType)).size < heros.length;
            const hasSameLocal = objToArr(heros.reduce((a, h) => (h.tags.forEach(t => a[t] = (a[t] ?? 0) + 1), a), {} as Record<HeroTag, number>)).some(([, n]) => n > 1);
            if (hasSameElement) cmds.heal(1, { target: CMD_MODE.MaxHurt });
            if (hasSameWeapon) cmds.getCard(1);
            if (hasSameLocal) cmds.adventure();
            return { isValid: cmds.notEmpty }
        }),

    332058: () => card(543).name('拯救世界的计划').since('v6.2.0').event().costSame(2)
        .description('下回合结束阶段时，双方出战角色生命值变为5。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/11/30/258999284/c41040ff25fb1baadd371a7ab66adebc_5752920990626840439.png')
        .handle(() => ({ status: 303247 })),

    332059: () => card(554).name('「穿越晨霭的冒险」').since('v6.3.0').event().costSame(0)
        .description('将[当前元素骰费用]最低的至多2张手牌置入牌组底，然后抓等量的牌。；【此牌被[舍弃]后：】[冒险]1次。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/01/07/258999284/d3c497c9d49542509973ce5610a9bfd2_4740578275200717567.png')
        .handle((_, event) => {
            const { hcardsCnt, cmds, execmds } = event;
            const cnt = Math.min(2, hcardsCnt);
            cmds.putCard({ cnt, mode: CMD_MODE.LowHandCard }).getCard(cnt);
            execmds.adventure();
            return { triggers: 'discard' }
        }),

    332060: () => card(568).name('天才的改造法').since('v6.4.0').event().costSame(0)
        .description('生成1张随机「道具」牌，赋予我方[当前元素骰费用]最高的2张手牌【sts206】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/2e3eafbb3c85f39b8c74da29cbf2e7eb_3845845969751186899.png')
        .handle((_, { cmds }) => cmds.getCard(1, { subtype: CARD_SUBTYPE.Item }).getStatus(206, { cnt: 2, mode: CMD_MODE.HighHandCard })),

    332061: () => card(569).name('叮铃哐啷军团').since('v6.4.0').event().costSame(1)
        .description('生成3张随机的原本元素骰费用等于3的卡牌加入手牌。；如果此卡牌被赋予了【sts206】，则赋予3张[当前元素骰费用]最高的手牌【sts206】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/4b0159faa4dcc0f4c11e6b872c3ef75b_521917860973659747.png')
        .handle((card, event) => {
            const { cmds } = event;
            cmds.getCard(3, { cardFilter: c => c.currDiceCost == 3 && !c.hasSubtype(CARD_SUBTYPE.Talent) });
            if (card.hasAttachment(206)) cmds.getStatus(206, { cnt: 3, mode: CMD_MODE.HighHandCard });
        }),

    332062: () => card(583).name('清扫时间').since('v6.5.0').event().costSame(0)
        .description('我方手牌中每存在1种附着状态，则生成1个随机基础元素骰。（至多生成2个）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/164bd46cc77f0088e8d8c0f80829ecbd_8462176553023300821.png')
        .handle((_, event) => {
            const { hcards, cmds } = event;
            const cnt = new Set(hcards.flatMap(c => c.attachments.map(a => a.id))).size;
            cmds.getDice(Math.min(2, cnt), { mode: CMD_MODE.Random });
        }),

    332063: () => card(605).name('小小灵蕈大幻戏').since('v6.7.0').costSame(5).canSelectHero(1)
        .tag(CARD_TAG.LocalResonance, CARD_TAG.Monster)
        .description('目标我方「魔物」角色造成的伤害+1。（不可叠加）；【此卡牌在手中，我方「魔物」角色使用技能后：】赋予此牌【sts202】。；【此牌被[舍弃]时：】我方随机「魔物」角色获得1点额外最大生命值。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/06/25/258999284/c535fdf2cdc2075e7c616a4e52780919_7128909373092390962.png')
        .handle((card, event) => {
            const { heros, selectHeros, random, hero, cmds, execmds, trigger } = event;
            cmds.getStatus(303249, { hidxs: selectHeros });
            if (trigger == 'skill' && hero.tags.includes(HERO_LOCAL.Monster)) execmds.getStatus(202, { cardFilter: c => c.entityId == card.entityId });
            else if (trigger == 'discard') execmds.addMaxHp(1, random(heros.allHidxs({ cdt: h => h.tags.includes(HERO_TAG.Monster) })));
            return { triggers: ['skill', 'discard'], canSelectHero: heros.map(h => h.tags.includes(HERO_TAG.Monster)) }
        }),

    332064: () => card(606).name('科研的动力').since('v6.7.0').event().costSame(1)
        .description('我方下3次打出[当前元素骰费用]大于等于3的卡牌后，生成1个随机基础元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/06/25/258999284/fd6bce9b154bf953ff3ec5d73cb546b2_6604622473035053291.png')
        .handle(() => ({ status: 303248 })),

    332065: () => card(618).name('「魔女的课业」').since('v7.0.0').event().costSame(1)
        .description('抓1张「天赋」牌。如果我方牌组中初始包含至少3张「天赋」牌，则赋予手牌中[当前元素骰费用]最高的随机1张「天赋」牌【sts202】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/08/11/258999284/c5188971d359f46b50047d76907c826f_1038508131556582599.png')
        .handle((_, event) => {
            const { cmds, playerInfo: { talentCnt } } = event;
            cmds.getCard(1, { subtype: CARD_SUBTYPE.Talent, isFromPile: true });
            if (talentCnt >= 3) cmds.getStatus(202, { cnt: 1, mode: CMD_MODE.HighHandCard, cardFilter: c => c.hasSubtype(CARD_SUBTYPE.Talent) });
        }),

    332066: () => card(619).name('齐聚共饮').since('v7.0.0').event().costSame(0)
        .description('【下个回合开始时：】双方各抓2张牌，随机生成2个随机元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/08/11/258999284/725ba534c639f5630ffe407c19abf242_6711367029104554432.png')
        .handle(() => ({ status: 303250, statusOppo: 303250 })),

    332067: () => card(642).name('奔月').since('v7.3.0').event().costSame(1)
        .description('抓1张「场地」牌，我方支援区每有1张卡牌，则额外赋予其1层【sts202】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/12/15/258999284/8abd4f23b8f9a15e0b6f3d3d73edc595_1436868961755884417.png')
        .handle((_, event) => {
            const { cmds, supports } = event;
            cmds.getCard(1, { isFromPile: true, subtype: CARD_SUBTYPE.Place })
                .callback((cmds, cards) => supports.length && cmds.getStatus([[202, supports.length]], { card: cards![0].entityId }))
        }),

    332068: () => card(653).name('那些我们所留驻的').since('v7.4.0').event().costSame(0)
        .description('我方手牌数量不低于3时可用。；【此卡牌被打出时：】治疗我方出战角色1点。；【若我方手牌数量不低于4：】额外将1张此牌随机置入我方牌组。；【若我方手牌数量不低于7：】额外为我方出战角色附属一层[护盾]。')
        .src('#')
        .handle((card, event) => {
            const { cmds, hcardsCnt } = event;
            cmds.heal(1);
            if (hcardsCnt >= 4) cmds.addCard(1, card.id);
            if (hcardsCnt >= 7) cmds.getStatus(203);
            return { isValid: hcardsCnt >= 3 }
        }),

    332069: () => card(654).name('炽烈的惊喜').since('v7.4.0').event().costSame(0)
        .description('在双方牌组中各随机生成4张事件牌。')
        .src('#')
        .handle((_, event) => {
            const { cmds, getCardIds } = event;
            cmds.addCard(4, getCardIds(c => c.type == CARD_TYPE.Event), { isNotPublic: true })
                .addCard(4, getCardIds(c => c.type == CARD_TYPE.Event), { isNotPublic: true, isOppo: true });
        }),

    333001: () => card(265).name('绝云锅巴').offline('v2').food().costSame(0).canSelectHero(1)
        .description('本回合中，目标角色下一次「普通攻击」造成的伤害+1。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/1e59df2632c1822d98a24047f97144cd_5355214783454165570.png')
        .handle(() => ({ status: 303301 })),

    333002: () => card(266).name('仙跳墙').offline('v1').food().costAny(2).canSelectHero(1)
        .description('本回合中，目标角色下一次「元素爆发」造成的伤害+3。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/d5f601020016ee5b999837dc291dc939_1995091421771489590.png')
        .handle(() => ({ status: 303302 })),

    333003: () => card(267).name('莲花酥').offline('v1').food().costSame(1).canSelectHero(1)
        .description('本回合中，目标角色下次受到的伤害-3。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/3df4388cf37da743d62547874329e020_8062215832659512862.png')
        .handle(() => ({ status: 303303 })),

    333004: () => card(268).name('北地烟熏鸡').offline('v2').food().costSame(0).canSelectHero(1)
        .description('本回合中，目标角色下一次「普通攻击」少花费1个[无色元素骰]。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/bea77758f2b1392abba322e54cb43dc4_7154513228471011328.png')
        .handle(() => ({ status: 303304 })),

    333005: () => card(269).name('甜甜花酿鸡').offline('v1').food().costSame(0).canSelectHero(1)
        .description('治疗目标角色1点。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/bb5528c89decc6e54ade58e1c672cbfa_4113972688843190708.png')
        .handle((_, { cmds }) => cmds.heal(1).res),

    333006: () => card(270).name('蒙德土豆饼').offline('v1').food().costSame(1).canSelectHero(1)
        .description('治疗目标角色2点。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/f1026f0a187267e7484d04885e62558a_1248842015783359733.png')
        .handle((_, { cmds }) => cmds.heal(2).res),

    333007: () => card(271).name('烤蘑菇披萨').offline('v1').food().costSame(1).canSelectHero(1)
        .description('治疗目标角色1点，两回合内结束阶段再治疗此角色1点。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/915af5fee026a95d6001559c3a1737ff_7749997812479443913.png')
        .handle((_, { cmds }) => (cmds.heal(1), { status: 303305 })),

    333008: () => card(272).name('兽肉薄荷卷').offline('v2').food().costSame(1).canSelectHero(1)
        .description('目标角色在本回合结束前，之后3次「普通攻击」都少花费1个[无色元素骰]。')
        .description('目标角色在本回合结束前，「普通攻击」都少花费1个[无色元素骰]。', 'v3.4.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/79683714/02a88d1110794248403455ca8a872a96_7596521902301090637.png')
        .handle(() => ({ status: 303306 })),

    333009: () => card(273).name('提瓦特煎蛋').since('v3.7.0').offline('v1').food().costSame(2).costSame(3, 'v4.1.0').canSelectHero(1)
        .description('复苏目标角色，并治疗此角色1点。').tag(CARD_TAG.Revive)
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/20/1694811/981cc0d2da6a2dc2b535b1ee25a77622_592021532068551671.png')
        .handle((_, { cmds }) => (cmds.revive(1), { status: 303307 })),

    333010: () => card(274).name('刺身拼盘').since('v3.7.0').offline('v3').food().costSame(1).canSelectHero(1)
        .description('目标角色在本回合结束前，「普通攻击」造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/20/1694811/66806f78b2ced1ea0be9b888d912a61a_8814575863313174324.png')
        .handle(() => ({ status: 303308 })),

    333011: () => card(275).name('唐杜尔烤鸡').since('v3.7.0').offline('v3').food().costAny(2)
        .description('本回合中，所有我方角色下一次「元素战技」造成的伤害+2。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/20/1694811/ebc939f0b5695910118e65f9acfc95ff_8938771284871719730.png')
        .handle((_, { heros }) => ({ status: 303309, hidxs: heros.allHidxs({ cdt: h => !h.heroStatus.has(303300) }) })),

    333012: () => card(276).name('黄油蟹蟹').since('v3.7.0').offline('v4').food().costAny(2)
        .description('本回合中，所有我方角色下次受到伤害-2。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/20/1694811/371abd087dfb6c3ec9435668d927ee75_1853952407602581228.png')
        .handle((_, { heros }) => ({ status: 303310, hidxs: heros.allHidxs({ cdt: h => !h.heroStatus.has(303300) }) })),

    333013: () => card(318).name('炸鱼薯条').since('v4.3.0').offline('v4').food().costAny(2)
        .description('本回合中，所有我方角色下次使用技能时少花费1个元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/17/258999284/21ece93fa784b810495128f6f0b14c59_4336812734349949596.png')
        .handle((_, { heros }) => ({ status: 303311, hidxs: heros.allHidxs({ cdt: h => !h.heroStatus.has(303300) }) })),

    333014: () => card(333).name('松茸酿肉卷').since('v4.4.0').food().costSame(2).canSelectHero(1)
        .description('治疗目标角色2点，3回合内结束阶段再治疗此角色1点。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/27/258999284/9001508071c110f4b13088edeb22c8b4_7346504108686077875.png')
        .handle((_, { cmds }) => (cmds.heal(2), { status: 303312 })),

    333015: () => card(361).name('缤纷马卡龙').since('v4.6.0').offline('v5').food().costAny(2).canSelectHero(1)
        .description('治疗目标角色1点，该角色接下来3次受到伤害后再治疗其1点。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/287f535c9a60620259bb149a75a3a001_7028948017645858669.png')
        .handle((_, { cmds }) => (cmds.heal(1), { status: 303313 })),

    333016: () => card(431).name('龙龙饼干').since('v5.1.0').offline('v4').food().costSame(0).canSelectHero(1)
        .description('本回合中，目标角色下一次使用「特技」少花费1个元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/04/258999284/e473f7de075963ef435079bafd6c0388_8656398544128053014.png')
        .handle(() => ({ status: 303314 })),

    333017: () => card(443).name('宝石闪闪').since('v5.2.0').food().costSame(1).canSelectHero(1)
        .description('目标角色获得1点额外最大生命值。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/11/17/258999284/a06469da4cbc09f6bba2ae51a6808f23_7880465946055268242.png')
        .handle((_, { cmds }) => cmds.addMaxHp(1)),

    333018: () => card(453).name('咚咚嘭嘭').since('v5.3.0').offline('v5').food().costSame(1).canSelectHero(1)
        .description('接下来3次名称不存在于初始牌组中牌加入我方手牌时，目标我方角色治疗自身1点。')
        .description('我方打出支援牌时，目标我方角色治疗自身1点。；[可用次数]：3', 'v5')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/12/30/258999284/1c24dbdc3c8e0b65b342ea2b88412222_1756624425919028253.png')
        .handle(() => ({ status: 303315 })),

    333019: () => card(460).name('温泉时光').since('v5.4.0').food().costSame(1).canSelectHero(1)
        .description('治疗目标，其数值等同于我方场上召唤物的数量。')
        .description('治疗目标角色1点，我方场上每有1个召唤物，则额外治疗1点。', 'v6.4.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/02/10/258999284/930a4ce59c928b77102192d730b2594b_856448637254416810.png')
        .handle((_, { cmds, summons: { length } }, ver) => cmds.heal(+ver.lt('v6.4.0') + length)),

    333020: () => card(468).name('奇瑰之汤').since('v5.5.0').food().costSame(1).canSelectHero(1)
        .description('从3个随机效果中[挑选]1个，对目标角色生效。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/3ebfcee5c42c2a66d25b18c2241d6fba_5980484403709677390.png')
        .explain(...Array.from({ length: 6 }, (_, i) => `botcrd33302${i + 1}`))
        .handle((_, { cmds }) => cmds.pickCard(3, CMD_MODE.UseCard, { card: [333021, 333022, 333023, 333024, 333025, 333026] })),

    333027: () => card(476).name('纵声欢唱').since('v5.6.0').food().costAny(3)
        .description('所有我方角色获得【sts303300】，抓2张牌，下2次切换角色少花费1个元素骰。')
        .description('所有我方角色获得【sts303300】，抓3张牌，下2次切换角色少花费1个元素骰。', 'v6.2.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/05/01/258999284/68aec147b8b8ad595f67e23817c6c82c_8949148080317603022.png')
        .handle((_, event, ver) => {
            const { cmds, heros } = event;
            cmds.getCard(ver.lt('v6.2.0') ? 3 : 2).getStatus(303321);
            return { hidxs: heros.allHidxs(), isValid: heros.every(h => !h.heroStatus.has(303300)) }
        }),

    333028: () => card(491).name('丰稔之赐').since('v5.7.0').food().costSame(1).canSelectHero(1)
        .description('治疗目标角色1点，目标角色之后2次[准备技能]时：治疗自身1点。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/16/258999284/bf2ec0fa0b9b29e7d9ab281075af73eb_586432453009953293.png')
        .handle((_, { cmds, heros }) => (cmds.heal(1), { status: 303322, canSelectHero: heros.map(() => true) })),

    333029: () => card(532).name('沉玉茶露').since('v6.1.0').food().costSame(0).canSelectHero(1)
        .description('选择1个我方角色，我方下2次[冒险]或结束阶段时，治疗目标角色1点。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/10/19/258999284/87fa17a97eba2f588d873a268dc81aad_8008270654175984249.png')
        .handle(() => ({ status: 303323 })),

    333030: () => card(595).name('转盘特调').since('v6.6.0').food().costSame(4).canSelectHero(1)
        .description('目标角色获得4次随机增益效果，其中效果如下：；治疗目标角色2点。；目标角色获得1点额外最大生命值。；目标角色下次使用技能少花费1个元素骰。；目标角色下次造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/05/16/258999284/3e6087cb18f320183ff1326cbdf99464_6546693287640771043.png')
        .handle((_, event) => {
            const { cmds, selectHeros: [hidx], random } = event;
            for (let i = 0; i < 4; ++i) {
                switch (random(3)) {
                    case 0: cmds.heal(2, { isOrder: true }); break;
                    case 1: cmds.addMaxHp(1, hidx, true); break;
                    case 2: cmds.getStatus(172); break;
                    case 3: cmds.getStatus(209); break;
                }
            }
        }),

    333031: () => card(607).name('白灵果派').since('v6.7.0').food().costSame(4).canSelectHero(1)
        .description('本回合目标角色下2次使用技能少花费2个元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/06/25/258999284/daf245c69dc1d46e683fc8a760eb7127_1195439098728177919.png')
        .handle(() => ({ status: 303324 })),

    211011: () => card(61).name('唯此一心').offline('v1').talent(2).costCryo(5)
        .description('{action}；装备有此牌的【hro】使用【ski】时：如果此技能在本场对局中曾经被使用过，则其对敌方后台角色造成的[穿透伤害]改为3点。')
        .description('{action}；装备有此牌的【hro】使用【ski】时：如果此技能在本场对局中曾经被使用过，则其造成的[冰元素伤害]+1，并且改为对敌方后台角色造成3点[穿透伤害]。', 'v3.7.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/15a100ee0285878fc5749663031fa05a_7762319984393418259.png')
        .handle((_, event, ver) => {
            if (ver.gte('v3.7.0')) return;
            return { addDmgCdt: isCdt(event.hero.skills[2].useCnt, 1) }
        }),

    211021: () => card(62).name('猫爪冰摇').offline('v2').talent(1).costCryo(3).costCryo(4, 'v4.1.0')
        .description('{action}；装备有此牌的【hro】生成的【sts111021】，所提供的[护盾]值+1。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/07/183046623/cb37f02217bcd8ae5f6e4a6eb9bae539_3357631204660850476.png'),

    211031: () => card(63).name('冷血之剑').offline('v2').talent(1).costCryo(3).costCryo(4, 'v6.0.0').perCnt(1)
        .description('{action}；装备有此牌的【hro】使用【ski】后：治疗自身2点。（每回合1次）')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/07/183046623/616ba40396a3998560d79d3e720dbfd2_3275119808720081204.png')
        .handle((card, event) => {
            const { hero, execmds } = event;
            if (card.perCnt <= 0 || !hero.isHurt) return;
            execmds.heal(2, { hidxs: hero.hidx });
            return { triggers: 'skilltype2', exec: () => card.minusPerCnt() }
        }),

    211041: () => card(64).name('吐纳真定').offline('v1').talent(1).costCryo(3).costCryo(4, 'v4.2.0')
        .description('{action}；装备有此牌的【hro】生成的【sts111041】获得以下效果：；使我方单手剑、双手剑或长柄武器角色的「普通攻击」伤害+1。')
        .description('{action}；装备有此牌的【hro】生成的【sts111041】获得以下效果：；初始[持续回合]+1，使我方单手剑、双手剑或长柄武器角色的「普通攻击」伤害+1。', 'v4.2.0')
        .src('https://patchwiki.biligame.com/images/ys/e/e6/qfsltpvntkjxioew81iehfhy5xvl7v6.png'),

    211051: () => card(65).name('寒天宣命祝词').offline('v1').talent().costCryo(2).perCnt(1)
        .description('装备有此牌的【hro】生成的【sts111052】会使所附魔角色造成的[冰元素伤害]+1。；切换到装备有此牌的【hro】时：少花费1个元素骰。（每回合1次）')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/07/183046623/7d706fd25ab0b3c4f8cca3af08d8a07b_2913232629544868049.png')
        .handle((card, event) => {
            if (event.switchHeroDiceCnt == 0 || card.perCnt <= 0) return;
            return {
                triggers: 'minus-switch-to',
                minusDiceHero: 1,
                exec: () => card.minusPerCnt(),
            }
        }),


    211061: () => card(66).name('战欲涌现').since('v3.5.0').offline('v2').talent(2).costCryo(3).energy(2)
        .description('{action}；装备有此牌的【hro】使用【ski,1】时，会额外为【smn111062】累积1点「能量层数」。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/02/27/12109492/54bfba5d0eb40f38a0b679808dbf3941_5181344457570733816.png'),

    211071: () => card(67).name('忘玄').since('v3.7.0').offline('v4').talent(1).costCryo(3)
        .description('{action}；装备有此牌的【hro】生成的【sts111071】被我方角色的「普通攻击」触发时：不消耗[可用次数]。（每回合1次）。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/9df7f8bf2b97688d9a8fae220b4ff799_2381296963104605530.png'),

    211081: () => card(68).name('起死回骸').since('v4.0.0').offline('v3').talent(2)
        .costCryo(4).costCryo(5, 'v4.7.0').energy(3)
        .description('{action}；装备有此牌的【hro】使用【ski】时，复苏我方所有倒下角色，并治疗其2点。（整场牌局限制2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/08/12/258999284/d5ef496771a846af08ec05fff036bf17_8628795343837772161.png'),

    211091: () => card(288).name('归芒携信').since('v4.3.0').offline('v4').talent(1).costCryo(3)
        .description('{action}；装备有此牌的【hro】在场时，每当【sts111092】造成伤害，就抓1张牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/12/258999284/bf34b0aa7f7664582ddb7eacaf1bd9ca_8982816839843813094.png')
        .handle((_, event) => {
            const { source, execmds } = event;
            if (source != 111092) return;
            execmds.getCard(1);
            return { triggers: 'dmg-after' }
        }),

    211101: () => card(338).name('以有趣相关为要义').since('v4.5.0').offline('v4').talent(1).costCryo(3).perCnt(1)
        .description('{action}；装备有此牌的【hro】在场时，我方角色进行「普通攻击」后：如果对方场上附属有【sts111101】，则治疗我方出战角色2点。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/29c5370c3846c6c0a5722ef1f6c94d97_1023653312046109359.png')
        .handle((card, event) => {
            const { heros, eheros, execmds } = event;
            if (card.perCnt <= 0 || eheros.every(h => !h.heroStatus.has(111101))) return;
            if (!heros.getFront().isHurt) return;
            execmds.heal(2);
            return { triggers: ['skilltype1', 'other-skilltype1'], exec: () => card.minusPerCnt() }
        }),

    211111: () => card(372).name('予行恶者以惩惧').since('v4.7.0').offline('v5').talent(0).costCryo(1).anydice(2).useCnt(0)
        .description('{action}；装备有此牌的【hro】受到伤害或治疗后，此牌累积1点「惩戒计数」。；装备有此牌的【hro】使用技能时：如果已有3点「惩戒计数」，则消耗3点使此技能伤害+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/03/258999284/ba5051d7c24ad430dcd83d95e4a6bf42_1747806350562559991.png')
        .handle((card, event) => {
            const { trigger } = event;
            return {
                triggers: ['getdmg', 'heal', 'skill'],
                addDmgCdt: isCdt(card.useCnt >= 3, 1),
                isAddTask: trigger != 'skill',
                exec: () => {
                    if (trigger == 'getdmg' || trigger == 'heal') {
                        card.addUseCnt();
                    } else if (trigger == 'skill' && card.useCnt >= 3) {
                        card.minusUseCnt(3);
                    }
                }
            }
        }),

    211121: () => card(410).name('梦晓与决意之刻').since('v5.0.0').offline('v5').talent(1).costCryo(3).perCnt(2)
        .description('{action}；装备有此牌的【hro】使用技能后，抓1张牌。（每回合至多触发2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/08/27/258999284/64216fa8f7b8b6af5888be62b1e5446f_690317746253684619.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            event.execmds.getCard(1);
            return { triggers: 'skill', exec: () => card.minusPerCnt() }
        }),

    211131: () => card(435).name('代行裁判').since('v5.2.0').talent(1).costCryo(3).perCnt(1)
        .description('{action}；装备有此牌的【hro】使用【ski】，或我方生成【sts111133】后，在手牌中生成1张【crd332002】。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/11/17/258999284/bd4108a18f1959114c7437640fd7e25f_8622667424074363979.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            const { source = -1, trigger, execmds } = event;
            const triggers: Trigger[] = ['skilltype2'];
            if (trigger == 'get-status' && source == 111133) triggers.push('get-status');
            execmds.getCard(1, { card: 332002 });
            return { triggers, exec: () => card.minusPerCnt() }
        }),

    211141: () => card(480).name('五重天的寒雨').since('v5.7.0').talent().costCryo(2).costCryo(1, 'v5.8.0').perCnt(1)
        .description('【敌方受到冻结或融化反应伤害后：】我方下2次造成的[水元素伤害]和[火元素伤害]+1，并使【hro】获得1点「夜魂值」。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/18/258999284/9ec020d270379d7f6e94952812af12e3_7325254312548425895.png')
        .handle((card, event) => {
            const { hero, hasDmg, execmds } = event;
            if (card.perCnt <= 0 || !hasDmg) return;
            execmds.getStatus(211142).getNightSoul(1, hero.hidx);
            return { triggers: ['Frozen-oppo', 'Melt-oppo'], exec: () => card.minusPerCnt() }
        }),

    211151: () => card(536).name('虹彩缤纷的甜点茶话').since('v6.2.0').talent(1).costCryo(4).perCnt(1)
        .description('{action}；【我方其他角色使用「普通攻击」后：】触发我方【smn111151】的「结束阶段」效果。（不消耗使用次数，每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/9278a2a5aca9d6422ea90e1ed06d2a59_2616688112080879031.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            event.execmds.summonTrigger({ selectSummon: 111151, trigger: 'trigger' });
            return { triggers: 'after-other-skilltype1', exec: () => card.minusPerCnt() }
        }),

    211161: () => card(547).name('湮远').since('v6.3.0').talent().costCryo(1).perCnt(1)
        .description('{quick。}；装备有此牌的【hro】在场，我方打出或[舍弃]【crd111163】时：对敌方出战角色造成1点[冰元素伤害]。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/01/12/258999284/25f0da057b1480e86eeb2ed92241e6e7_2329386620477613058.png')
        .handle((card, event) => {
            const { hcard, execmds } = event;
            if (card.perCnt <= 0 || hcard?.id != 111163) return;
            execmds.attack(1, DAMAGE_TYPE.Cryo);
            return { triggers: ['card', 'discard'], exec: () => card.minusPerCnt() }
        }),

    211171: () => card(558).name('依随的策援').since('v6.4.0').talent(1).costCryo(3)
        .description('{action}；装备有此卡牌的【hro】在场时，【sts111171】触发后会额外使该角色本回合下次「普通攻击」造成的[物理伤害]+2。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/1e57a66c80c1aba48bf3bcab8c8e7513_8901422416588149921.png'),

    211181: () => card(646).name('爱若流光，逝如欢歌').since('v7.4.0').talent(1).costCryo(1).perCnt(0b11)
        .description('{action}；【装备有此牌的〖hro〗使用〖ski,2〗后：】获得9层【sts111183】。（每回合1次）；【装备有此牌的〖hro〗使用〖ski〗后：】获得5层【sts111182】。（每回合1次）')
        .src('#')
        .handle((card, event) => {
            const { execmds, trigger } = event;
            const isTriggered1 = trigger == 'skilltype3' && (card.perCnt >> 0 & 1) == 1;
            const isTriggered2 = trigger == 'skilltype2' && (card.perCnt >> 1 & 1) == 1;
            const triggers: Trigger[] = [];
            if (isTriggered1) {
                triggers.push('skilltype3')
                execmds.getStatus([[111183, 9]]);
            }
            if (isTriggered2) {
                triggers.push('skilltype2');
                execmds.getStatus(111182);
            }
            return {
                triggers,
                exec: () => {
                    if (isTriggered1) card.setPerCnt(card.perCnt & ~(1 << 0));
                    if (isTriggered2) card.setPerCnt(card.perCnt & ~(1 << 1));
                }
            }
        }),

    211182: () => card(647).name('不愈之刺').since('v7.4.0').hexenzirkel(-2).costCryo(1)
        .description('[战斗行动]：我方出战角色为【hro】时，装备此牌。；〔*[card]【hro】装备此牌后：我方场上每有1张「天赋」，【hro】获得3层【sts111183】。〕；装备有此牌的【hro】使用【rsk11184】或【ski,2】时：如果【sts111183】已达到9层，则本次造成的伤害+3。')
        .src('#')
        .handle((_, event) => {
            const { heros, hero: { heroStatus }, cmds, skill } = event;
            const talentCnt = 1 + heros.reduce((a, c) => a + c.equipments.filter(s => s.hasSubtype(CARD_SUBTYPE.Talent)).length, 0);
            if (talentCnt > 0) cmds.getStatus([[111183, talentCnt * 3]]);
            if (skill?.id != 11184 && skill?.id != 11183 || heroStatus.get(111183)?.useCnt != 9) return;
            return { triggers: 'skill', addDmgCdt: 3 }
        }),

    212011: () => card(69).name('光辉的季节').offline('v1').talent(1).costHydro(3).costHydro(4, 'v4.2.0').perCnt(1)
        .description('{action}；装备有此牌的【hro】在场时，【smn112011】会使我方执行「切换角色」行动时少花费1个元素骰。（每回合1次）')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/07/183046623/a0b27dbfb223e2fe52b7362ad80c3d76_4257766629162615403.png')
        .handle((card, event) => {
            const { summons, switchHeroDiceCnt } = event;
            if (card.perCnt <= 0 || !summons.has(112011) || switchHeroDiceCnt == 0) return;
            return {
                triggers: 'minus-switch',
                minusDiceHero: 1,
                exec: () => card.minusPerCnt(),
            }
        }),

    212021: () => card(70).name('重帘留香').offline('v2').talent(1).costHydro(3).costHydro(4, 'v4.2.0')
        .description('{action}；装备有此牌的【hro】生成的【sts112021】，会在我方出战角色受到至少为2的伤害时抵消伤害，并且初始[可用次数]+1。')
        .description('{action}；装备有此牌的【hro】生成的【sts112021】初始[可用次数]+1。', 'v4.2.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/07/183046623/eb3cd31f7a2c433499221b5664a264f3_3086723857644931388.png'),

    212031: () => card(71).name('沉没的预言').offline('v1').talent(2).costHydro(3).energy(3)
        .description('{action}；装备有此牌的【hro】出战期间，我方引发的[水元素相关反应]伤害额外+2。')
        .src('https://patchwiki.biligame.com/images/ys/d/de/1o1lt07ey988flsh538t7ywvnpzvzjk.png')
        .handle((_, event) => ({ triggers: 'elReaction-Hydro', addDmgCdt: isCdt(event.hero.isFront, 2) })),

    212032: () => card(614).name('天步真原').since('v7.0.0').hexenzirkel(0).costHydro(1).anydice(1)
        .description('{action我方下次蒸发反应造成的伤害+2并}；【hro】「普通攻击」少花费1个[无色元素骰]，并且「普通攻击」后使我方下次蒸发反应造成的伤害+2。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/08/11/258999284/10a5f7cc29ff8e05a936dd8965ddc17a_1968827553868839637.png')
        .handle((_, event) => {
            const { cmds, execmds } = event;
            execmds.addCmds(cmds.getStatus(212033));
            return { triggers: 'after-skilltype1', minusDiceSkill: { skilltype1: [0, 1, 0] } }
        }),

    212041: () => card(72).name('深渊之灾·凝水盛放').since('v3.7.0').offline('v3').talent(1).costHydro(3).costHydro(4, 'v4.1.0')
        .description('{action}；结束阶段：装备有此牌的【hro】在场时，敌方出战角色附属有【sts112043】，则对其造成1点[穿透伤害]。')
        .description('{action}；结束阶段：装备有此牌的【hro】在场时，对敌方所有附属有【sts112043】的角色造成1点[穿透伤害]。', 'v4.1.0')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/e56754de22dbaf1cfb84ce85af588d21_7106803920286784988.png'),

    212051: () => card(73).name('匣中玉栉').since('v3.5.0').offline('v2').talent(2).costHydro(3).energy(2)
        .description('{action}；装备有此牌的【hro】使用【ski】时：召唤一个[可用次数]为1的【smn112051】\\；如果【smn112051】已在场，则改为使其[可用次数]+1。；【sts112052】存在期间，【smn112051】造成的伤害+1。')
        .description('{action}；装备有此牌的【hro】使用【ski】时：如果【smn112051】已在场，则改为使其[可用次数]+1。；【sts112052】存在期间，【smn112051】造成的伤害+1。', 'v4.2.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/02/27/12109492/5e980c377a2142322435bb4487b4f8fc_5354100201913685764.png')
        .handle((_, event) => {
            const { hero, isSummon } = event;
            if (!hero.heroStatus.has(112052) || isSummon != 112051) return;
            return { triggers: 'dmg', addDmgCdt: 1 }
        }),

    212061: () => card(74).name('镜华风姿').since('v3.6.0').offline('v3').talent(1).costHydro(3)
        .description('{action}；附属有【sts112061】的【hro】「普通攻击」后：所附属角色本回合中下次「普通攻击」少花费2个[无色元素骰]。（该次普通攻击不会重复触发此卡牌的效果）')
        .description('{action}；装备有此牌的【hro】触发【sts112061】的效果时，对于生命值不多于6的敌人伤害+2。', 'v6.3.0', 'v3')
        .description('{action}；装备有此牌的【hro】触发【sts112061】的效果时，对于生命值不多于6的敌人伤害+1。', 'v4.7.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/04/11/12109492/a222141c6f996c368c642afe39572e9f_2099787104835776248.png')
        .handle((_, event, ver) => {
            const { hero, eDmgedHero } = event;
            if (ver.lt('v6.3.0')) {
                if (eDmgedHero.hp <= 6 && hero.heroStatus.has(112061)) {
                    return { triggers: 'skilltype1', addDmgCdt: ver.lt('v4.7.0') && !ver.isOffline ? 1 : 2 }
                }
                return;
            }
            if (!hero.heroStatus.has(112061) || hero.heroStatus.has(212062)) return;
            return { triggers: 'skilltype1', status: 212062 }
        }),

    212071: () => card(75).name('衍溢的汐潮').since('v3.8.0').offline('v2').talent(2).costHydro(3).costHydro(4, 'v4.2.0').energy(2)
        .description('{action}；装备有此牌的【hro】生成的【sts112072】额外具有以下效果：我方角色「普通攻击」后：造成1点[水元素伤害]。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/07/14/183046623/64b78d95471e27f99a8cf1cf2a946537_1864982310212941599.png'),

    212081: () => card(76).name('星天的花雨').since('v4.2.0').offline('v4').talent(1).costHydro(3)
        .description('{action}；装备有此牌的【hro】在场时：我方【smn112082】造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/11/08/258999284/8cc9e5054277fa7e344648ac99671e7d_2129982885233274884.png')
        .handle((_, event) => {
            if (event.isSummon != 112082) return;
            return { triggers: 'dmg', addDmgCdt: 1 }
        }),

    212091: () => card(289).name('猜先有方').since('v4.2.0').offline('v4').talent(1).costHydro(3)
        .description('{action}；【投掷阶段：】装备有此牌的【hro】在场，则我方队伍中每有1种元素类型，就使1个元素骰总是投出[万能元素骰]。（最多3个）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/09/258999284/3914bb6ef21abc1f7e373cfe38d8be27_3734095446197720091.png')
        .handle((_, event) => ({
            triggers: 'phase-dice',
            element: DICE_COST_TYPE.Omni,
            cnt: Math.min(3, new Set(event.heros.map(h => h.element)).size),
        })),

    212101: () => card(339).name('古海孑遗的权柄').since('v4.5.0').offline('v5').talent(0).costHydro(1).anydice(2)
        .description('{action}；我方角色引发[水元素相关反应]后：装备有此牌的【hro】接下来2次造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/d419604605c1acde00b841ecf8c82864_58733338663118408.png')
        .handle((_, event) => {
            const { skill, hero } = event;
            if (!skill?.isHeroSkill) return;
            return {
                triggers: ['elReaction-Hydro', 'other-elReaction-Hydro'],
                status: 112103,
                hidxs: hero.hidx,
            }
        }),

    212111: () => card(373).name('「诸君听我颂，共举爱之杯！」').since('v4.7.0').offline('v5').talent(1).costHydro(3)
        .description('{action}；装备有此牌的【hro】使用【ski】时，会对自身附属【sts112116】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/03/258999284/fb5f84b550dcdcfcff9197573aee45a8_1289322499384647153.png')
        .handle((_, event) => {
            const { hero, cmds } = event;
            if (hero.tags.includes(HERO_TAG.ArkheOusia)) return;
            cmds.useSkill({ skillId: 12122 });
            return { triggers: 'skill' }
        }),

    212131: () => card(436).name('应有适当的休息').since('v5.2.0').talent(1).costHydro(3)
        .description('{action}；装备有此牌的【hro】使用【ski】后，使我方接下来2次「元素战技」或召唤物造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/11/18/258999284/87596a798d0c90b9c572100e46e3b0e6_5333461488553294390.png')
        .handle((_, { execmds }) => (execmds.getStatus(112135), { triggers: 'skilltype2' })),

    212141: () => card(446).name('夜域赐礼·波涛顶底').since('v5.3.0').talent().costHydro(1).perCnt(1)
        .description('【装备有此牌的〖hro〗切换为「出战角色」时：】触发1个随机我方「召唤物」的「结束阶段」效果。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/12/31/258999284/92151754bedb92e5b3e0f97b6a83325d_6443479384111696580.png')
        .handle((card, event) => {
            const { summons, execmds } = event;
            if (card.perCnt <= 0 || summons.length == 0) return { notPreview: true }
            execmds.summonTrigger({ isRandom: true });
            return { triggers: 'switch-to', notPreview: true, exec: () => card.minusPerCnt() }
        }),

    212151: () => card(573).name('愿一切欢睦陪伴你').since('v6.5.0').talent(2).costHydro(3).energy(2).tag(CARD_TAG.NonDefeat)
        .description('{action}；【装备有此牌的〖hro〗在场时，我方角色被击倒时：】如果我方场上存在【sts112151】，则消耗所有【sts112151】，使该角色[免于被击倒]，并治疗该角色到2点生命值。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/9a0eb459e86399a81ad6d57be21a1c67_7762291992829725301.png')
        .handle((status, event) => {
            const { execmds, sourceHidx, combatStatus } = event;
            status.variables[CARD_TAG.NonDefeat] = combatStatus.has(112151) ? 2 : 0;
            execmds.revive(2, sourceHidx);
            return {
                triggers: ['will-killed', 'other-will-killed'],
                exec: () => combatStatus.get(112151)?.dispose(),
            }
        }),

    212161: () => card(574).name('天才之为构造之责任').since('v6.5.0').talent(2).costPyro(3).energy(2).perCnt(1)
        .description('{action}；【装备有此牌的〖hro〗在场时，我方触发感电、月感电、绽放、月绽放、结晶（水）或月结晶反应时：】该次伤害+2，并且赋予我方[当前元素骰费用]最高的1张手牌【sts206】。（每回合1次）。')
        .description('{action}；【装备有此牌的〖hro〗在场时，我方触发感电、月感电、绽放及月绽放反应时：】该次伤害+2，并且赋予我方[当前元素骰费用]最高的1张手牌【sts206】。（每回合1次）。', 'v7.1.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/09/80663279/be2e26f9fedcd9f7641d94b885688034_4719055711681842693.png')
        .handle((card, event, ver) => {
            if (card.perCnt <= 0) return;
            const triggers: Trigger[] = [
                'ElectroCharged', 'other-ElectroCharged',
                'LunarElectroCharged', 'other-LunarElectroCharged',
                'Bloom', 'other-Bloom',
                'LunarBloom', 'other-LunarBloom',
            ];
            if (ver.gte('v7.1.0')) {
                triggers.push(
                    'elReaction-Geo:Hydro', 'other-elReaction-Geo:Hydro',
                    'LunarCrystallize', 'other-LunarCrystallize',
                );
            }
            event.execmds.getStatus(206, { cnt: 1, mode: CMD_MODE.HighHandCard });
            return { triggers, addDmgCdt: 2, exec: () => card.minusPerCnt() }
        }),

    212171: () => card(622).name('遍照花海，隐入群山').since('v7.1.0').talent(1).costHydro(3).perCnt(2)
        .description('{action}；【装备有此牌的〖hro〗在场时，敌方受到[月感电]后：】我方一名充能未满的角色获得1点[充能]。；【敌方受到[月绽放]后：】我方出战角色下次受到的伤害-1。；【敌方受到[月结晶]后：】自动免费打出手牌中[当前元素骰费用]最高的1张【crd211】。（每回合2次）')
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6ab3168d/c001b6210c2fa2eb336617d2dffbce3b.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            const { trigger, execmds, heros } = event;
            if (trigger == 'LunarElectroCharged-oppo') {
                execmds.getEnergy(1, { hidxs: heros.allHidxs({ cdt: h => !h.isFullEnergy, limit: 1 }) });
            } else if (trigger == 'LunarBloom-oppo') {
                execmds.getStatus(112173);
            } else if (trigger == 'LunarCrystallize-oppo') {
                execmds.useCard({ cardFilter: c => c.id == 211, mode: CMD_MODE.HighHandCard });
            }
            return {
                triggers: ['LunarElectroCharged-oppo', 'LunarBloom-oppo', 'LunarCrystallize-oppo'],
                exec: () => card.minusPerCnt(),
            }
        }),

    213011: () => card(77).name('流火焦灼').offline('v1').talent(1).costPyro(3)
        .description('{action}；装备有此牌的【hro】每回合第2次与第3次使用【ski】时，少花费1个[火元素骰]。')
        .description('{action}；装备有此牌的【hro】每回合第2次使用【ski】时，少花费1个[火元素骰]。', 'v4.7.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/75720734/5d72a776e175c52de3c4ebb113f2b9e7_2138984540269318755.png')
        .handle((_, event, ver) => {
            const { hero: { skills: [, { useCntPerRound }] } } = event;
            if (useCntPerRound == 1 || (ver.gte('v4.7.0') && useCntPerRound == 2)) {
                return { triggers: 'skill', minusDiceSkill: { skilltype2: [1, 0, 0], elDice: ELEMENT_TYPE.Pyro } }
            }
        }),

    213021: () => card(78).name('交叉火力').offline('v1').talent(1).costPyro(3).costPyro(4, 'v4.2.0')
        .description('{action}；装备有此牌的【hro】施放【ski】时，自身也会造成1点[火元素伤害]。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/07/183046623/101e8ef859847643178755f3bcacbad5_4705629747924939707.png'),

    213031: () => card(79).name('冒险憧憬').offline('v4').talent(2).costPyro(4).energy(2)
        .description('{action}；装备有此牌的【hro】生成的【sts113031】，其伤害提升效果改为总是生效，不再具有生命值限制。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/044617980be5a70980f7826036963e74_8167452876830335549.png'),

    213041: () => card(80).name('一触即发').since('v3.7.0').offline('v2').talent(1).costPyro(3)
        .description('{action}；【〖hro〗「普通攻击」后：】如果此牌和【smn113041】仍在场，则引爆【smn113041】，造成4点[火元素伤害]。')
        .description('{action}；【〖hro〗「普通攻击」后：】如果此牌和【smn113041】仍在场，则引爆【smn113041】，造成3点[火元素伤害]。', 'v4.2.0')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/2a48f2862634d319b9165838de944561_3946596064567874908.png'),

    213051: () => card(81).name('长野原龙势流星群').offline('v3').talent(1).costPyro(1).costPyro(2, 'v4.7.0')
        .description('{action}；装备有此牌的【hro】生成的【sts113051】触发后：额外造成1点[火元素伤害]。', 'v4.2.0', 'vlatest')
        .description('{action}；装备有此牌的【hro】生成的【sts113051】初始[可用次数]+1，且触发后：额外造成1点[火元素伤害]。', 'v4.7.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/07/183046623/126c63df7d92e7d9c0a815a7a54558fc_6536428182837399330.png'),

    213061: () => card(82).name('砰砰礼物').since('v3.4.0').offline('v5').talent(1).costPyro(3)
        .description('{action}；装备有此牌的【hro】生成的【sts113061】的[可用次数]+1。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/01/16/12109492/0cca153cadfef3f9ccfd37fd2b306b61_8853740768385239334.png'),

    213062: () => card(615).name('火花魔法').since('v7.0.0').hexenzirkel().costPyro(1).perCnt(2)
        .description('{quick。}；〔*[card]【hro】附属【sts113061】。〕；【所附属角色进行[重击]后：】造成2点[火元素伤害]。（每回合2次）。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/08/11/258999284/7409a52a139435cece3a7d58238bfdd4_2541029163231702981.png')
        .handle((card, event) => {
            const { cmds, execmds, isChargedAtk } = event;
            cmds.getStatus(113061);
            if (card.perCnt <= 0 || !isChargedAtk) return;
            execmds.attack(2, DAMAGE_TYPE.Pyro);
            return { triggers: 'skilltype1', exec: () => card.minusPerCnt() }
        }),

    213071: () => card(83).name('血之灶火').since('v3.7.0').offline('v2').talent(1).costPyro(2)
        .description('{action}；装备有此牌的【hro】在生命值不多于6时，造成的[火元素伤害]+1。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/950a1fe6fcb977429942fcf0db1a6cc6_4713651560561730973.png')
        .handle((_, event) => {
            if (event.hero.hp > 6) return;
            return { triggers: 'Pyro-dmg', addDmgCdt: 1 }
        }),

    213081: () => card(84).name('最终解释权').since('v3.8.0').offline('v3').talent(0).costPyro(1).anydice(2)
        .description('{action}；装备有此牌的【hro】进行[重击]时：对生命值不多于6的敌人造成的伤害+1。；如果触发了【sts113081】，则在技能结算后抓1张牌。')
        .description('{action}；装备有此牌的【hro】进行[重击]时：对生命值不多于6的敌人造成的伤害+1。', 'v4.2.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/07/14/183046623/ad8a2130c54da3c3f25d094b7019cb69_4536540887547691720.png')
        .handle((_, event, ver) => {
            const { isChargedAtk, hero, eDmgedHero, execmds } = event;
            if (!isChargedAtk) return;
            if ((ver.gte('v4.2.0') || ver.isOffline) && hero.heroStatus.has(113081)) execmds.getCard(1);
            return { triggers: 'skilltype1', addDmgCdt: isCdt(eDmgedHero.hp <= 6, 1) }
        }),

    213091: () => card(85).name('崇诚之真').since('v4.1.0').offline('v4').talent(1).costPyro(4)
        .description('{action}；【结束阶段：】如果装备有此牌的【hro】生命值不多于6，则治疗该角色2点。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/09/25/258999284/161a55bb8e3e5141557f38536579e897_3725263134237782114.png')
        .handle((_, event) => ({
            triggers: 'phase-end',
            isAddTask: true,
            exec: () => {
                const { hero, execmds } = event;
                if (hero.hp > 6) return true;
                execmds.heal(2, { hidxs: hero.hidx });
            }
        })),

    213101: () => card(290).name('完场喝彩').since('v4.3.0').offline('v5').talent(1).costPyro(3).perCnt(1)
        .description('{action}；装备有此牌的【hro】在场时，【hro】自身和【smn113101】对具有‹3火元素附着›的角色造成的伤害+2。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/be471c09e294aaf12766ee17b624ddcc_5013564012859422460.png')
        .handle((card, event) => {
            const { eDmgedHero, skill, isSummon } = event;
            const isAttachPyro = eDmgedHero.attachElement.includes(ELEMENT_TYPE.Pyro);
            if (card.perCnt > 0 && isAttachPyro && (getHidById(skill?.id) == card.userType || isSummon == 113101)) {
                return { triggers: 'dmg', addDmgCdt: 2, exec: () => card.minusPerCnt() }
            }
        }),

    213111: () => card(323).name('僚佐的才巧').since('v4.4.0').offline('v3').talent(2).costPyro(3).energy(2)
        .description('{action}；装备有此牌的【hro】生成的【sts113112】，初始[可用次数]+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/27/258999284/d1ba5d6f1a7bdb24e95ca829357df03a_6674733466390586160.png'),

    213121: () => card(374).name('地狱里摇摆').since('v4.7.0').offline('v5').talent(0).costPyro(1).anydice(2).perCnt(1)
        .description('{action}；【装备有此牌的〖hro〗使用技能时：】如果我方手牌数量不多于1，则造成的伤害+2。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/03/258999284/219c7c6843e4ead2ab8ab2ce7044f5c3_8151320593747508491.png')
        .handle((card, { hcardsCnt }) => {
            if (hcardsCnt > 1 || card.perCnt <= 0) return;
            return { triggers: 'skill', addDmgCdt: 2, exec: () => card.minusPerCnt() }
        }),

    213131: () => card(398).name('尖兵协同战法').since('v4.8.0').talent().costPyro(2)
        .description('【队伍中包含‹3火元素›角色和‹4雷元素›角色且不包含其他元素的角色，才能打出：】将此牌装备给【hro】。；装备有此牌的【hro】在场，敌方角色受到超载反应伤害后：我方接下来造成的2次[火元素伤害]或[雷元素伤害]+1。（包括扩散反应造成的[火元素伤害]或[雷元素伤害]）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/63d30082fb5068d4b847292c999003a4_5250915378710745589.png')
        .handle((_, event) => {
            const { heros, execmds, hasDmg } = event;
            execmds.getStatus(113134);
            return {
                isValid: heros.hasOnlyElements(ELEMENT_TYPE.Pyro, ELEMENT_TYPE.Electro),
                triggers: isCdt(hasDmg, ['Overload', 'other-Overload']),
            }
        }),

    213141: () => card(456).name('所有的仇与债皆由我偿…').since('v5.4.0').talent(-2).costPyro(1).costPyro(2, 'v5.8.0')
        .description('[战斗行动]：我方出战角色为【hro】时，对该角色打出，使【hro】附属3层【sts122】。；【装备有此牌的〖hro〗受到伤害时:】如果【hro】附属了【sts122】，则消耗1层【sts122】，抵消1点伤害。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/02/11/258999284/9770a329be6b9be3965bc3240c531cb4_511464347620244194.png')
        .handle(() => ({ status: [[122, 3]] })),

    213151: () => card(481).name('「人之名」解放').since('v5.7.0').talent().costPyro(1).perCnt(1)
        .description('〔*[card]从3张【驰轮车】中[挑选]1张加入手牌。〕；【我方打出特技牌后：】若可能，【hro】恢复1点「夜魂值」。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/18/258999284/7f0315e54bdbff9c6558af0465452bb5_6729482251847915815.png')
        .explain(...Array.from({ length: 3 }, (_, i) => `botcrd11315${i + 4}`))
        .handle((card, event) => {
            const { hcard, hero, cmds, execmds } = event;
            cmds.pickCard(3, CMD_MODE.GetCard, { card: [113154, 113155, 113156] });
            if (!hcard?.hasSubtype(CARD_SUBTYPE.Vehicle) || card.perCnt <= 0) return;
            const nightSoul = hero.heroStatus.get(113151);
            if (!nightSoul || nightSoul.useCnt >= nightSoul.maxCnt) return;
            execmds.getNightSoul(1, hero?.hidx);
            return { triggers: 'card', exec: () => card.minusPerCnt() }
        }),

    213161: () => card(537).name('通明庇佑').since('v6.2.0').talent(2).costPyro(3).energy(3).perCnt(1)
        .description('{action}；【所附属角色进行[下落攻击]时】：伤害额外+1。；【所附属角色使用「元素战技」后：】治疗所附属角色2点。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/7cc67262f53993cd99b112aa67c52ff4_3345731763164736393.png')
        .handle((card, event) => {
            const { trigger, execmds, hidx, isFallAtk } = event;
            if (trigger == 'fallatk') return { triggers: trigger, addDmgCdt: +isFallAtk }
            if (card.perCnt <= 0) return;
            execmds.heal(2, { hidxs: hidx });
            return { triggers: 'after-skilltype2', exec: () => card.minusPerCnt() }
        }),

    213171: () => card(611).name('红土之逆').since('v7.0.0').talent(2).costPyro(4).energy(2)
        .description('[战斗行动]：我方出战角色为【hro】时，装备此牌。；【hro】装备此牌后，根据自身当前「元素爆发」立刻使用一次‹#f4dca2【rsk13173】›或‹#f4dca2【rsk13174】›。；【所附属角色使用〖rsk13173〗后：】我方下4次造成的伤害+1。；【所附属角色使用〖rsk13174〗后：】我方【hro】与【sts113172】造成的伤害+2。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/08/11/258999284/5a434f7f3d62ad38e6b4201a92663384_4447113462646707731.png')
        .handle((_, event) => {
            const { skill, execmds } = event;
            if (skill?.id == 13173) execmds.getStatus(113173);
            else if (skill?.id == 13174) execmds.getStatus(113174);
            return { triggers: isCdt(execmds.notEmpty, 'after-skill') }
        }),

    213172: () => card(631).name('升华赞歌').since('v7.2.0').hexenzirkel().costPyro(1)
        .description('{quick}；【打出此牌与每个行动阶段开始，我方场上至少有2张魔导牌时：】根据我方的【hro】当前「元素爆发」获得以下效果：本回合敌方下3次受到的[火元素伤害]+1。或【hro】为出战角色时，我方下次造成的蒸发与融化伤害+3。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/11/02/258999284/09122edf04eea43e594317cacbecf157_2875220838216148587.png')
        .handle((_, event) => {
            const { cmds, execmds, heros, hero: { skills: [, , { id }] } } = event;
            if (heros.filter(h => h.hexenzirkelSlot != null).length < 2) return;
            cmds.getStatus(113176 + id - 13173);
            execmds.addCmds(cmds);
            return { triggers: 'phase-start' }
        }),

    213181: () => card(648).name('静念').since('v7.4.0').talent(0).costPyro(1).anydice(1).perCnt(1)
        .description('{action}；装备有此牌的【hro】使用「普通攻击」少花费一个[无色元素骰]。（每回合1次）；使用「普通攻击」后，抓一张「天赋」牌。')
        .src('#')
        .handle((card, event) => ({
            triggers: ['skilltype1', 'after-skilltype1'],
            minusDiceSkill: isCdt(card.perCnt > 0, { skilltype1: [0, 1, 0] }),
            exec: () => {
                const { trigger, isMinusDiceSkill, execmds, hcard } = event;
                if (trigger == 'skilltype1' && isMinusDiceSkill && !hcard && card.perCnt > 0) card.minusPerCnt();
                if (trigger == 'after-skilltype1') execmds.getCard(1, { subtype: CARD_SUBTYPE.Talent, isFromPile: true });
            }
        })),

    213182: () => card(649).name('光自暗来').since('v7.4.0').hexenzirkel(-4).costPyro(12).variables('handcard', 1)
        .description('[战斗行动]：装备给我方的【hro】。；〔*[card]生成1层【sts113183】。〕；装备有此牌的【hro】在场时，我方【sts113183】造成的伤害翻倍。；【我方打出「天赋」牌后：】赋予此牌2层【sts202】。')
        .src('#')
        .handle((card, event) => {
            const { cmds, execmds, hcard, trigger } = event;
            cmds.getStatus(113183);
            if (trigger == 'card' && hcard?.hasSubtype(CARD_SUBTYPE.Talent)) {
                execmds.getStatus([[202, 2]], { card: card.entityId });
            }
            return { triggers: 'card', isAddTask: false }
        }),

    214011: () => card(86).name('噬星魔鸦').offline('v4').talent(1).costElectro(3)
        .description('{action}；装备有此牌的【hro】生成的【smn114011】，会在【hro】「普通攻击」后造成2点[雷元素伤害]。（需消耗[可用次数]）')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/07/183046623/95879bb5f97234a4af1210b522e2c948_1206699082030452030.png'),

    214012: () => card(616).name('宵世幻奏').since('v7.0.0').hexenzirkel().costElectro(2).perCnt(3)
        .subtype(ver => ver.gte('v7.4.0'), CARD_SUBTYPE.Action)
        .description('[战斗行动]：装备给我方的【hro】。；〔*[card]召唤【smn114011】。〕；【smn114011】在场时，我方[雷元素相关反应]造成的伤害+1。（每回合3次）')
        .description('{quick。}；〔*[card]召唤【smn114011】。〕；【smn114011】在场时，我方[雷元素相关反应]造成的伤害+1。（每回合3次）', 'v7.4.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/08/11/258999284/597c14715883aae2532c0e1131015d7e_4667715454188777212.png')
        .handle((card, event) => {
            const { cmds, summons } = event;
            cmds.getSummon(114011);
            if (!summons.has(114011) || card.perCnt <= 0) return;
            return {
                triggers: ['elReaction-Electro', 'other-elReaction-Electro'],
                addDmgCdt: 1,
                exec: () => card.minusPerCnt(),
            }
        }),

    214021: () => card(87).name('觉醒').offline('v3').talent(1).costElectro(3).costElectro(4, 'v4.2.0').perCnt(1).perCnt(0, 'v4.2.0')
        .description('{action}；装备有此牌的【hro】使用【ski】后：使我方一个‹4雷元素›角色获得1点[充能]。（出战角色优先，每回合1次）')
        .description('{action}；装备有此牌的【hro】使用【ski】后：使我方一个‹4雷元素›角色获得1点[充能]。（出战角色优先）', 'v4.2.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/07/183046623/7b07468873ea01ee319208a3e1f608e3_1769364352128477547.png')
        .handle((card, event, ver) => {
            const { heros, execmds } = event;
            if ((ver.gte('v4.2.0') || ver.isOffline) && card.perCnt <= 0) return;
            const hidxs = heros.allHidxs({ cdt: h => h.element == ELEMENT_TYPE.Electro && !h.isFullEnergy, limit: 1 });
            if (hidxs.length == 0) return;
            execmds.getEnergy(1, { hidxs });
            return { triggers: 'after-skilltype2', exec: () => { (ver.gte('v4.2.0') || ver.isOffline) && card.minusPerCnt() } }
        }),

    214022: () => card(623).name('苍雷奔涌').since('v7.1.0').hexenzirkel(-2).costElectro(2)
        .description('[战斗行动]：我方出战角色为【hro】时，装备此牌。；我方【hro】如果未附属【sts114021】，则自身附属持续回合为1的【sts114021】。；装备有此牌的【hro】附属【sts114021】期间，我方【sts114021】造成的伤害+1。')
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6ab3168d/6029acd1ccf60874ed5cf08a441b4ba2.png')
        .handle((_, event) => {
            const { cmds, hero: { heroStatus }, source } = event;
            if (!heroStatus.has(114021)) cmds.getStatus([[114021, 1]]);
            if (source != 114021) return;
            return { triggers: 'dmg', addDmgCdt: 1 }
        }),

    214031: () => card(88).name('抵天雷罚').offline('v1').talent(1).costElectro(3)
        .description('{action}；装备有此牌的【hro】生成的【sts114032】获得以下效果：初始[持续回合]+1，并且会使所附属角色造成的[雷元素伤害]+1。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/07/183046623/58e4a4eca066cc26e6547f590def46ad_1659079510132865575.png'),

    214041: () => card(89).name('落羽的裁择').offline('v4').talent(1).costElectro(3).perCnt(2).perCnt(1, 'v5.0.0').perCnt(0, 'v4.8.0')
        .description('{action}；装备有此牌的【hro】在【sts114041】的「凭依」级数至少为2时使用【ski】时，造成的伤害额外+1。（每回合2次）')
        .description('{action}；装备有此牌的【hro】在【sts114041】的「凭依」级数至少为2时使用【ski】时，造成的伤害额外+2。（每回合1次）', 'v5.0.0')
        .description('{action}；装备有此牌的【hro】在【sts114041】的「凭依」级数为偶数时使用【ski】时，造成的伤害额外+1。', 'v4.8.0')
        .description('{action}；装备有此牌的【hro】在【sts114041】的「凭依」级数为3或5时使用【ski】时，造成的伤害额外+1。', 'v4.2.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/07/183046623/b4f218c914886ea4ab9ce4e0e129a8af_2603691344610696520.png')
        .handle((card, event, ver) => {
            const stsCnt = (event.hero.heroStatus.getUseCnt(114041)) - ((ver.gte('v4.8.0') || ver.isOffline) ? 1 : 0);
            let addDmgCdt = 0;
            if (
                ver.lt('v4.2.0') && [3, 5].includes(stsCnt) ||
                ver.lt('v4.8.0') && stsCnt % 2 == 0 ||
                (ver.gte('v5.0.0') || ver.isOffline) && stsCnt >= 2 && card.perCnt > 0
            ) {
                addDmgCdt = 1;
            } else if ((ver.gte('v4.8.0') || ver.isOffline) && stsCnt >= 2 && card.perCnt > 0) {
                addDmgCdt = 2;
            }
            if (addDmgCdt == 0) return;
            return {
                triggers: 'skilltype2',
                addDmgCdt,
                exec: () => { (ver.gte('v4.8.0') || ver.isOffline) && card.minusPerCnt() }
            }
        }),

    214051: () => card(90).name('霹雳连霄').since('v3.4.0').offline('v2').talent(1).costElectro(3)
        .description('{action}；装备有此牌的【hro】使用【rsk14054】后：使【hro】本回合内「普通攻击」少花费1个[无色元素骰]。')
        .description('{action}；装备有此牌的【hro】在[准备技能]期间受过伤害后：使【hro】本回合内「普通攻击」少花费1个[无色元素骰]。', 'v4.2.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/01/16/12109492/c3004d7c3873556c01124277c58b4b87_6946169426849615589.png'),

    214061: () => card(91).name('我界').since('v3.5.0').offline('v1')
        .talent(1).talent(2, 'v4.2.0').costElectro(3).costElectro(4, 'v4.2.0').energy(0).energy(2, 'v4.2.0')
        .description('{action}；装备有此牌的【hro】在场时，我方附属有【sts114063】的角色，「元素战技」和「元素爆发」造成的伤害额外+1。')
        .description('{action}；装备有此牌的【hro】在场时，我方附属有【sts114063】的‹4雷元素›角色，「元素战技」和「元素爆发」造成的伤害额外+1。', 'v6.6.0', 'v1')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/02/27/12109492/3eb3cbf6779afc39d7812e5dd6e504d9_148906889400555580.png')
        .handle((_, event, ver) => {
            if (!event.heros.find(h => h.isFront && (ver.gte('v6.6.0') || h.element == ELEMENT_TYPE.Electro) && h.heroStatus.has(114063))) return;
            return {
                addDmgCdt: 1,
                triggers: ['skilltype2', 'skilltype3', 'other-skilltype2', 'other-skilltype3'],
            }
        }),

    214071: () => card(92).name('万千的愿望').since('v3.7.0').offline('v3').talent(2).costElectro(3).costElectro(4, 'v5.7.0').energy(2)
        .description('{action}；装备有此牌的【hro】使用【ski】时每消耗1点「愿力」，都使造成的伤害额外+1。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/bea2df42c6cb8eecf724f2da60554278_2483208280861354828.png'),

    214081: () => card(93).name('神篱之御荫').since('v3.7.0').offline('v3').talent(2).costElectro(3).energy(2)
        .description('{action}；装备有此牌的【hro】通过【ski】消灭了【smn114081】后，本回合下次使用【ski,1】时少花费2个元素骰。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/bdb47c41b068190b9f0fd7fe1ca46bf3_449350753177106926.png'),

    214091: () => card(94).name('脉冲的魔女').since('v4.0.0').offline('v1').talent().costElectro(1).perCnt(1)
        .description('切换到装备有此牌的【hro】后：使敌方出战角色附属【sts114091】。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/08/12/203927054/608b48c391745b8cbae976d971b8b8c0_2956537094434701939.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            event.execmds.getStatus(114091, { isOppo: true });
            return { triggers: 'switch-to', exec: () => card.minusPerCnt() }
        }),

    214101: () => card(95).name('酌盈剂虚').since('v4.2.0').offline('v5').talent(2).costElectro(3).energy(2)
        .description('{action}；装备有此牌的【hro】所召唤的【smn114102】，对生命值不多于6的角色造成的治疗+1，使没有[充能]的角色获得[充能]时获得量+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/11/08/258999284/da73eb59f8fbd54b1c3da24d494108f7_706910708906017594.png'),

    214111: () => card(362).name('割舍软弱之心').since('v4.6.0').offline('v5').talent(2).costElectro(4).costElectro(3, 'v5.3.0')
        .perCnt(1).energy(2).tag(CARD_TAG.NonDefeat)
        .description('{action}；装备有此牌的【hro】被击倒时：角色[免于被击倒]，并治疗该角色到1点生命值。（每回合1次）；如果装备有此牌的【hro】生命值不多于5，则该角色造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/b53d6688202a139f452bda31939162f8_3511216535123780784.png')
        .handle((card, event) => {
            const { hero, trigger, execmds, sourceHidx, hidx } = event;
            if (trigger == 'reset') {
                card.variables[CARD_TAG.NonDefeat] = 1;
                return;
            }
            if (card.perCnt > 0 && sourceHidx == hidx && trigger == 'will-killed') {
                execmds.revive(1, hidx);
                return {
                    triggers: trigger,
                    exec: () => {
                        card.minusPerCnt();
                        card.variables[CARD_TAG.NonDefeat] = 0;
                    }
                }
            }
            return { triggers: 'skill', addDmgCdt: isCdt(hero.hp <= 5, 1) }
        }),

    214121: () => card(447).name('破夜的明焰').since('v5.3.0').talent(1).costElectro(2)
        .description('{action}；【我方角色引发[雷元素相关反应]后：】本回合【hro】下次造成的伤害+1。（可叠加，最多叠加到+3）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/12/31/258999284/fe3f64e0a6220b41d9db19a6cbb7c8e8_815543173218385253.png')
        .handle((_, event) => {
            const { hero, skill, execmds } = event;
            if (!skill?.isHeroSkill || hero.heroStatus.getUseCnt(114122) == 3) return;
            execmds.getStatus(114122, { hidxs: hero.hidx });
            return { triggers: ['elReaction-Electro', 'other-elReaction-Electro'] }
        }),

    214131: () => card(471).name('巡日塔门书').since('v5.6.0').talent().costElectro(1).perCnt(1)
        .description('〔*[card]我方【hro】获得1点[充能]。〕；我方【hro】因【ski,3】扣除[充能]后，获得1点[充能]。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/05/06/258999284/c76d4ed584fd2bbc82310df761039167_284204024608898385.png')
        .handle((card, event) => {
            const { cmds, execmds, hero: { hidx }, source } = event;
            cmds.getEnergy(1, { hidxs: hidx });
            if (card.perCnt <= 0 || source != 14134) return;
            execmds.getEnergy(1);
            return { triggers: 'trigger', exec: () => card.minusPerCnt() }
        }),

    214141: () => card(509).name('「沃陆之邦」的训教').since('v6.0.0').talent(2).costElectro(3).energy(2)
        .description('{action}；装备有此牌的【hro】生成的【sts114142】，初始[可用次数]+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/09/09/258999284/ff3a1c64a570322d545de6e7d54379a3_1819244806685269268.png'),

    214151: () => card(524).name('正义英雄的凯旋').since('v6.1.0').talent().costElectro(1)
        .description('{quick。}；【〖hro〗触发〖ski,3〗后：】获得1点[充能]。；装备有此牌的【hro】的「元素爆发」造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/10/19/258999284/1383d6710957d9fd50914d36ffec2c59_6222275807968976109.png')
        .handle((_, event) => {
            const { execmds, hero, hidx, source } = event;
            const triggers: Trigger[] = [];
            if (source == 14154 && !hero.isFullEnergy) {
                triggers.push('trigger');
                execmds.getEnergy(1, { hidxs: hidx });
            }
            return { triggers, addDmgType3: 1 }
        }),

    214161: () => card(548).name('林雾间的行迹').since('v6.3.0').talent().costElectro(1).perCnt(1)
        .description('{quick。}；我方每回合首次引发的感电反应造成的[穿透伤害]+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/01/12/258999284/a8e80c34d2dbcc14c144e8c706fbadc4_6701785820151555329.png')
        .handle(card => {
            if (card.perCnt <= 0) return;
            return {
                triggers: ['ElectroCharged', 'other-ElectroCharged'],
                addPdmg: 1,
                exec: () => card.minusPerCnt(),
            }
        }),

    214171: () => card(559).name('循环整流引擎').since('v6.4.0').talent().costElectro(1)
        .description('{quick。}；〔*[card]赋予敌方随机1张手牌【sts204】，然后重复1次。〕；【我方触发[月感电]反应后：】赋予敌方随机1张手牌【sts201】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/423a164b96316f0d67f8d05af17d64fd_6727740156208800832.png')
        .handle((_, event) => {
            const { cmds, execmds } = event;
            cmds.getStatus(204, { isOppo: true }).getStatus(204, { isOppo: true });
            execmds.getStatus(201, { isOppo: true });
            return { triggers: ['LunarElectroCharged', 'other-LunarElectroCharged'] }
        }),

    214181: () => card(587).name('拨开雪翳之幕').since('v6.6.0').talent().costElectro(1).perCnt(1)
        .description('{quick。}；〔*[card]【hro】获得1点[充能]。〕；【我方触发月感电反应后：】【hro】获得1点[充能]。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/05/16/258999284/a7ada109634db57f21e37b69e80ce793_8499686901183692327.png')
        .handle((card, event) => {
            const { cmds, execmds, hero: { hidx } } = event;
            cmds.getEnergy(1, { hidxs: hidx });
            if (card.perCnt <= 0) return;
            execmds.addCmds(cmds);
            return { triggers: ['LunarElectroCharged', 'other-LunarElectroCharged'], exec: () => card.minusPerCnt() }
        }),

    215011: () => card(96).name('混元熵增论').offline('v1').talent(2).costAnemo(3).energy(2).energy(3, 'v4.2.0')
        .description('{action}；装备有此牌的【hro】生成的【smn115011】已转换成另一种元素后：我方造成的此类元素伤害+1。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/07/183046623/93fb13495601c24680e2299f9ed4f582_2499309288429565866.png'),

    215012: () => card(624).name('七循之理').since('v7.1.0').hexenzirkel().costAnemo(3)
        .description('{quick}；〔*[card]召唤【smn115011】。〕；【smn115011】在场时，我方附属了「天赋」的角色造成的伤害+1。')
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6ab3168d/2c474ea01ab0807be4c567164a62a64f.png')
        .handle((_, event) => {
            const { cmds, summons, source, heros } = event;
            cmds.getSummon(115011);
            if (!summons.has(115011) || !heros.get(source)?.equipments.some(q => q.hasSubtype(CARD_SUBTYPE.Talent))) return;
            return { triggers: ['skill-dmg', 'other-skill-dmg'], addDmgCdt: 1 }
        }),

    215021: () => card(97).name('蒲公英的国土').offline('v1').talent(2).costAnemo(4).energy(2)
        .description('{action}；装备有此牌的【hro】在场时，【smn115021】会使我方造成的[风元素伤害]+1。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/07/183046623/4e162cfa636a6db51f166d7d82fbad4f_6452993893511545582.png'),

    215031: () => card(98).name('绪风之拥').since('v3.7.0').offline('v2').talent(1).costAnemo(3)
        .description('{action}；装备有此牌的【hro】生成的【sts115031】触发后，会使本回合中我方角色下次「普通攻击」少花费1个[无色元素骰]。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/f46cfa06d1b3ebe29fe8ed2c986b4586_6729812664471389603.png'),

    215032: () => card(617).name('颂时风若').since('v7.0.0').hexenzirkel().costAnemo(3)
        .description('{quick。}；〔*[card]召唤【smn115034】。〕；我方召唤【smn115034】后，本回合中所附属角色下2次「普通攻击」造成的[物理伤害]变为[风元素伤害]，并且少花费2个[无色元素骰]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/08/11/258999284/599d532be7fd3e51a11d870a1f275764_3380813916607352839.png')
        .handle((_, event) => {
            const { cmds, sourceSummon, execmds, hidx } = event;
            cmds.getSummon(115034);
            if (sourceSummon?.id != 115034) return;
            execmds.getStatus(215033, { hidxs: hidx });
            return { triggers: 'summon-generate' }
        }),

    215041: () => card(99).name('降魔·护法夜叉').since('v3.7.0').offline('v2').talent(2).costAnemo(3).energy(2)
        .description('{action}；装备有此牌的【hro】附属【sts115041】期间，使用【ski,1】时少花费1个[风元素骰]。（每附属1次【sts115041】，可触发2次）')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/fae27eb5db055cf623a80c11e08bb07c_2875856165408881126.png'),

    215051: () => card(100).name('风物之诗咏').since('v3.8.0').offline('v3').talent(1).costAnemo(3)
        .description('{action}；装备有此牌的【hro】引发扩散反应后：使我方角色和召唤物接下来2次所造成的的被扩散元素类型的伤害+1。（每种元素类型分别计算次数）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/07/14/183046623/dd06fa7b0ec63f3e60534a634ebd6fd2_9125107885461849882.png')
        .handle((_, event) => {
            const { trigger } = event;
            const windEl = trigger.startsWith('elReaction-Anemo') ?
                PURE_ELEMENT_TYPE[trigger.slice(trigger.indexOf(':') + 1) as PureElementType] :
                ELEMENT_TYPE.Anemo;
            return {
                triggers: 'elReaction-Anemo',
                status: isCdt(windEl != ELEMENT_TYPE.Anemo, 115050 + (6 + ELEMENT_CODE[windEl]) % 10),
            }
        }),

    215061: () => card(101).name('梦迹一风').since('v4.1.0').offline('v4').talent(1).costAnemo(4)
        .description('{action}；装备有此牌的【hro】在【sts115061】状态下进行[重击]后：下次从该角色执行「切换角色」行动时少花费1个元素骰，并且造成1点[风元素伤害]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/09/25/258999284/08a42903fcff2a5249ef1fc4021ecf7a_492792879105973370.png')
        .handle((_, event) => {
            const { isChargedAtk, hero, execmds } = event;
            if (isChargedAtk && hero.heroStatus.has(115061)) {
                execmds.getStatus(115062, { hidxs: hero.hidx });
                return { triggers: 'skilltype1' }
            }
        }),

    215071: () => card(324).name('偷懒的新方法').since('v4.4.0').offline('v5').talent(1).costAnemo(3).perCnt(1)
        .description('{action}；装备有此牌的【hro】为出战角色期间，我方引发扩散反应时：抓2张牌。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/27/258999284/8399149d2618f3566580df22b153579a_4849308244790424730.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            event.execmds.getCard(2);
            return { triggers: 'Swirl', exec: () => card.minusPerCnt() }
        }),

    215081: () => card(291).name('如影流露的冷刃').since('v4.3.0').offline('v5').talent(1).costAnemo(3)
        .description('{action}；装备有此牌的【hro】每回合第二次使用【ski】时：伤害+2，并强制敌方切换到前一个角色。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/09214e6eaeb5399f4f1dd78e7a9fcf66_5441065129648025265.png'),

    215091: () => card(352).name('妙道合真').since('v4.6.0').talent(2).costAnemo(3).energy(2)
        .description('{action}；装备有此牌的【hro】所召唤的【smn115093】入场时和行动阶段开始时：生成1个[风元素骰]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/6f4712bcbbe53515e63c1de112a58967_7457105821554314257.png'),

    215101: () => card(411).name('知是留云僊').since('v5.0.0').offline('v4').talent(1).costAnemo(3).useCnt(0).perCnt(2)
        .description('{action}；我方切换角色时，此牌累积1层「风翎」。（每回合最多累积2层）；装备有此牌的【hro】使用【ski,0】时，消耗所有「风翎」，每消耗1层都使伤害+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/08/27/258999284/62bc79a32ed8d588a83497004487fb3c_1818674885518885960.png')
        .handle((card, event) => {
            const { trigger } = event;
            if (trigger == 'switch' && card.perCnt <= 0) return;
            return {
                triggers: ['switch', 'skilltype1'],
                addDmgCdt: isCdt(trigger == 'skilltype1', card.useCnt),
                isAddTask: trigger == 'switch',
                exec: () => {
                    if (trigger == 'switch') {
                        card.addUseCnt();
                        card.minusPerCnt();
                    } else if (trigger == 'skilltype1') card.setUseCnt();
                }
            }
        }),

    215111: () => card(482).name('子弹的戏法').since('v5.7.0').talent().event().costAnemo(1)
        .description('〔*[card][快速行动]：我方【hro】在场时，对该角色打出。〕；将一张【crd115113】加入手牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/17/258999284/d0d3e9ce9700c9ba9225042e22b0d25c_108209558149032615.png')
        .handle((_, { cmds }) => cmds.getCard(1, { card: 115113 }).res),

    215121: () => card(495).name('舞袂翩兮扬玉霓').since('v5.8.0').talent(1).costAnemo(3).perCnt(1)
        .description('{action}；【装备有此牌的〖hro〗在场，我方角色进行普通攻击时：】获得1层【sts115121】。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/d836580126ee628ba68f0c9e3ebacbcb_1067461203333824690.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            event.execmds.getStatus(115121);
            return { triggers: ['skilltype1', 'other-skilltype1'], exec: () => card.minusPerCnt() }
        }),

    215131: () => card(496).name('奇想天开捕物帐').since('v5.8.0').talent(1).costAnemo(3)
        .description('{action}；【sts115132】提高的伤害额外+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/5a397c87c8f81a20fb69d9483299781f_5902943097195617602.png'),

    215141: () => card(510).name('缠忆君影梦相见').since('v6.0.0').talent(1).costAnemo(3).perCnt(2)
        .description('{action}；如果【hro】是出战角色，则我方造成的[冰元素伤害][水元素伤害][火元素伤害][雷元素伤害]+1。（包括我方引发的任意元素扩散的伤害，每回合2次）')
        .description('{action}；如果【hro】是出战角色，则我方造成的[冰元素伤害][水元素伤害][火元素伤害][雷元素伤害]+1。（包括角色引发的任意元素扩散的伤害，每回合2次）', 'v6.1.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/09/08/258999284/58631fd1402624eea99a18ae87102c34_6983160622552680267.png')
        .handle((card, event, ver) => {
            if ((ver.lt('v6.1.0') && !event.hero?.isFront) || card.perCnt <= 0) return;
            return {
                addDmgCdt: 1,
                triggers: [
                    'Cryo-dmg', 'Cryo-dmg-Swirl', 'Hydro-dmg', 'Hydro-dmg-Swirl',
                    'Pyro-dmg', 'Pyro-dmg-Swirl', 'Electro-dmg', 'Electro-dmg-Swirl',
                ],
                exec: () => card.minusPerCnt(),
            }
        }),

    215151: () => card(525).name('温敷战术包扎').since('v6.1.0').talent().costAnemo(1).perCnt(2)
        .description('{quick，治疗我方受伤最多的角色1点。}；装备有此牌的【hro】在场时，我方触发[风元素相关反应]、【感电】或[月感电]反应后，治疗我方受伤最多的角色1点。（每回合2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/10/21/258999284/775d537c80b16d221072fd4d4f86bbda_2936420837169196536.png')
        .handle((card, event) => {
            const { heros, cmds, execmds } = event;
            const hidxs = heros.getMaxHurtHidxs();
            cmds.heal(1, { hidxs });
            if (card.perCnt <= 0 || hidxs.length == 0) return;
            execmds.heal(1, { hidxs });
            return {
                triggers: [
                    'elReaction-Anemo', 'other-elReaction-Anemo',
                    'ElectroCharged', 'other-ElectroCharged',
                    'LunarElectroCharged', 'other-LunarElectroCharged',
                ],
                exec: () => card.minusPerCnt(),
            }
        }),

    215161: () => card(612).name('暗巷的黠慧').since('v7.0.0').talent(1).costAnemo(3).perCnt(1)
        .description('{action}；【hro】切换成出战角色时，如果敌方手牌数量大于或等于我方手牌数量，则随机复制2张敌方手牌。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/08/11/258999284/48b649dbe25dcb16972c0ea6885dd856_73858066934118652.png')
        .handle((card, event) => {
            const { ehcards, ehcardsCnt, hcardsCnt, execmds, random } = event;
            if (ehcardsCnt < hcardsCnt || card.perCnt <= 0) return;
            execmds.getCard(2, { card: random(ehcards, 2) });
            return { triggers: 'switch-to', exec: () => card.minusPerCnt() }
        }),

    215171: () => card(632).name('「因为无人能夺去我们歌唱的自由」').since('v7.2.0').talent(1).costAnemo(3).perCnt(1)
        .description('{action}；装备有此牌的【hro】为出战角色，我方触发扩散反应后，我方下一次造成的[风元素伤害]与被扩散元素造成的伤害+1。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/11/03/258999284/3cd6fa5d96fd21ee88c8a83edddf7f4a_2314926785413235128.png')
        .handle((card, event) => {
            const { hero, trigger } = event;
            if (card.perCnt <= 0 || !hero.isFront) return;
            const status = [217];
            const windEl = trigger.startsWith('elReaction-Anemo') ?
                PURE_ELEMENT_TYPE[trigger.slice(trigger.indexOf(':') + 1) as PureElementType] :
                ELEMENT_TYPE.Anemo;
            if (windEl != ELEMENT_TYPE.Anemo) status.push(212 + ELEMENT_CODE[windEl]);
            return { triggers: 'elReaction-Anemo', status, exec: () => card.minusPerCnt() }
        }),

    215172: () => card(633).name('重光临晨').since('v7.2.0').hexenzirkel().costAnemo(3)
        .description('{quick}；〔*[card]生成【crd115172】。〕；我方【hro】使用「普通攻击」后，赋予我方手牌中1张【crd115172】【sts202】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/11/03/258999284/e235d4d4e7465578cc0dbbea9287eec0_7048520329219710703.png')
        .handle((_, event) => {
            const { cmds, execmds } = event;
            cmds.getCard(1, { card: 115172 });
            execmds.getStatus(202, { card: 115172 });
            return { triggers: 'after-skilltype1' }
        }),

    216011: () => card(102).name('储之千日，用之一刻').offline('v1').talent(1).costGeo(3).costGeo(4, 'v6.0.0')
        .description('{action}；装备有此牌的【hro】在场时，【sts116011】会使我方造成的[岩元素伤害]+1。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/07/183046623/8b72e98d01d978567eac5b3ad09d7ec1_7682448375697308965.png'),

    216021: () => card(103).name('支援就交给我吧').offline('v1').talent(1).costGeo(3).perCnt(1)
        .description('{action}；装备有此牌的【hro】「普通攻击」后：如果此牌和【sts116021】仍在场，治疗我方所有角色1点。（每回合1次）')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/07/183046623/4c6332fd42d6edc64633a44aa900b32f_248861550176006555.png')
        .handle((card, event) => {
            const { heros, combatStatus, execmds } = event;
            if (!combatStatus.has(116021) || card.perCnt <= 0) return;
            execmds.heal(1, { hidxs: heros.allHidxs() });
            return { triggers: 'skilltype1', exec: () => card.minusPerCnt() }
        }),

    216031: () => card(104).name('炊金馔玉').since('v3.7.0').offline('v2').talent(2).costGeo(5).perCnt(3).perCnt(0, 'v5.7.0', 'v2')
        .description('{action}；装备有此牌的【hro】生命值至少为7时，【hro】造成的伤害和我方召唤物造成的[岩元素伤害]+1。（每回合3次）')
        .description('{action}；装备有此牌的【hro】生命值至少为7时，【hro】造成的伤害和我方召唤物造成的[岩元素伤害]+1。', 'v5.7.0', 'v2')
        .description('{action}；装备有此牌的【hro】在场时，我方出战角色在[护盾]角色状态或[护盾]出战状态的保护下时，我方召唤物造成的[岩元素伤害]+1。', 'v4.8.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/05/24/255120502/1742e240e25035ec13155e7975f7fe3e_495500543253279445.png')
        .handle((card, event, ver) => {
            const { hero, heros, combatStatus, skill, isSummon } = event;
            if (ver.lt('v4.8.0') && !ver.isOffline) {
                const fhero = heros.getFront();
                const istShield = fhero?.heroStatus.has(STATUS_TYPE.Shield);
                const ostShield = combatStatus.has(STATUS_TYPE.Shield);
                if ((!istShield && !ostShield) || isSummon == -1) return;
                return { triggers: 'Geo-dmg', addDmgCdt: 1 }
            }
            if (hero.hp < 7 || (ver.gte('v5.7.0') && card.perCnt <= 0)) return;
            const triggers: Trigger[] = [];
            if (getHidById(skill?.id) == hero.id) triggers.push('dmg');
            if (isSummon > -1) triggers.push('Geo-dmg')
            return { triggers, addDmgCdt: 1, exec: () => { ver.gte('v5.7.0') && card.minusPerCnt() } }
        }),

    216041: () => card(105).name('神性之陨').since('v4.0.0').offline('v2').talent(1).costGeo(3)
        .description('{action}；装备有此牌的【hro】在场时，如果我方场上存在【smn116041】，则我方角色进行[下落攻击]时少花费1个[无色元素骰]，并且造成的伤害+1。')
        .description('{action}；装备有此牌的【hro】在场时，如果我方场上存在【smn116041】，则我方角色进行[下落攻击]时造成的伤害+1。', 'v4.8.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/08/12/82503813/d10a709aa03d497521636f9ef39ee531_3239361065263302475.png')
        .handle((_, event) => {
            const { summons, isFallAtk } = event;
            if (summons.has(116041) && isFallAtk) {
                return { triggers: ['fallatk', 'other-fallatk'], addDmgCdt: 1 }
            }
        }),

    216042: () => card(625).name('白芒之书').since('v7.1.0').hexenzirkel().costGeo(2)
        .description('{quick}；〔*[card]召唤【smn116041】。〕；我方召唤【smn116041】时，生成2层【sts116042】，并生成1个随机基础元素骰。')
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6ab3168d/c7bcdb7e18586f767f7d3d454ba581c8.png')
        .handle((_, event) => {
            const { cmds, execmds, sourceSummon } = event;
            cmds.getSummon(116041);
            if (sourceSummon?.id != 116041) return;
            execmds.getStatus(116042).getDice(1, { mode: CMD_MODE.Random });
            return { triggers: 'summon-generate' }
        }),

    216051: () => card(106).name('荒泷第一').since('v3.6.0').offline('v3').talent(0).costGeo(1).anydice(2)
        .description('{action}；装备有此牌的【hro】每回合第2次及以后使用【ski】时：如果触发【sts116054】，伤害额外+1。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/04/11/12109492/46588f6b5a254be9e797cc0cfe050dc7_8733062928845037185.png')
        .handle((_, event) => {
            const { hero: { heroStatus, skills: [{ useCntPerRound }] }, isChargedAtk } = event;
            if (isChargedAtk && useCntPerRound >= 1 && heroStatus.has(116054)) {
                return { triggers: 'skilltype1', addDmgCdt: 1 }
            }
        }),

    216061: () => card(292).name('犬奔·疾如风').since('v4.3.0').offline('v3').talent(1).costGeo(3).perCnt(1)
        .description('{action}；装备有此牌的【hro】在场时，我方角色造成[岩元素伤害]后：如果场上存在【sts116061】，抓1张牌。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/5355a3c8d887fd0cc8fe8301c80d48ba_7375558397858714678.png')
        .handle((card, event) => {
            const { combatStatus, skill, execmds } = event;
            if (!combatStatus.has(116061) || card.perCnt <= 0 || !skill?.isHeroSkill) return;
            execmds.getCard(1);
            return { triggers: ['Geo-dmg', 'other-Geo-dmg'], exec: () => card.minusPerCnt() }
        }),

    216071: () => card(375).name('庄谐并举').since('v4.7.0').offline('v4').talent(2).costGeo(3).energy(2)
        .description('{action}；装备有此牌的【hro】在场，且我方触发【sts116073】时：如果我方没有手牌，则使此次技能伤害+2。')
        .description('{action}；装备有此牌的【hro】在场时，我方没有手牌，则【sts116073】会使「普通攻击」造成的伤害额外+2。', 'v4.8.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/03/258999284/51cdfbb5318ad7af6ad0eece4ef05423_8606735009174856621.png'),

    216081: () => card(399).name('不明流通渠道').since('v4.8.0').offline('v5').talent(1).costGeo(3).perCnt(1)
        .description('{action}；【装备有此牌的〖hro〗使用技能后：】抓2张【crd116081】。（每回合1次）')
        .description('{action}；【装备有此牌的〖hro〗使用技能后：】生成1张【crd116081】，加入手牌。（每回合1次）', 'v5')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/ff75f3060780eb4e510f0f60c336dcb6_6404286710698044326.png')
        .handle((card, event, ver) => {
            const { pile, execmds } = event;
            if (card.perCnt <= 0 || !hasObjById(pile, 116081)) return;
            if (ver.isOffline) execmds.getCard(1, { card: 116081 });
            else execmds.getCard(2, { card: 116081, isFromPile: true });
            return { triggers: 'after-skill', exec: () => card.minusPerCnt() }
        }),

    216091: () => card(423).name('落染五色').since('v5.1.0').talent(1).costGeo(4).costGeo(3, 'v5.4.0')
        .description('{action}；装备有此牌的【hro】使用【ski】时：额外召唤1个【smn116094】，并改为从4个【smn116097】中[挑选]1个并召唤。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/469388e91dfc3c32fa631dbd8984bb1c_6906890829853379228.png'),

    216101: () => card(463).name('夜域赐礼·团结炉心').since('v5.5.0').talent().costGeo(1)
        .perCnt(1).useCnt(-1).useCnt(2, 'v5.8.0').isResetUseCnt()
        .description('【此牌在场时：】我方【crd116102】或【smn116103】触发效果后，抓1张牌。（每回合1次）')
        .description('【此牌在场时：】我方【crd116102】或【smn116103】触发效果后，抓1张牌。（每回合2次）', 'v5.8.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/7ea16a7248792acc5537e24a314873da_1609938321358552737.png')
        .handle((card, event, ver) => {
            const { skill, isSummon, execmds } = event;
            if (card.perCnt <= 0 || (isSummon != 116103 && skill?.id != 1161021)) return;
            execmds.getCard(1);
            return {
                triggers: 'dmg',
                exec: () => {
                    if (ver.lt('v5.8.0')) card.minusUseCnt();
                    if (ver.gte('v5.8.0') || card.useCnt == 0) card.minusPerCnt();
                }
            }
        }),

    216111: () => card(472).name('丛山锻火驰行').since('v5.6.0').talent(1).costGeo(2).perCnt(2)
        .description('{action}；【装备有此牌的〖hro〗在场时：】切换至【hro】或由【hro】切换至其他角色时，若目标处于【sts116111】状态，则回复1点「夜魂值」。（每回合2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/05/06/258999284/948de7cc9342fabe613ec2ab1a4c7fd8_3345062314156566314.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            const { hero, heros, sourceHidx, trigger, execmds } = event;
            const thidx = trigger == 'switch-to' ? hero.hidx : sourceHidx;
            const nightSoul = heros[thidx]?.heroStatus.get(STATUS_TYPE.NightSoul);
            const triggers: Trigger[] = [];
            if (nightSoul && nightSoul.useCnt < nightSoul.maxCnt) triggers.push('switch-to', 'switch-from');
            execmds.getNightSoul(1, thidx);
            return {
                isValid: !hero.heroStatus.has(116111),
                triggers,
                isAddTask: true,
                exec: () => card.minusPerCnt(),
            }
        }),

    216121: () => card(626).name('噬枝之麋').since('v7.1.0').talent(-2).costGeo(1).notResetPerCnt()
        .description('[战斗行动]：我方出战角色为【hro】时，装备此牌。；〔*[card]生成1层【sts116122】。〕；【装备有此牌的〖hro〗在场时：】每消耗2层【sts116122】，生成1张手牌【crd116121】。〔[slot]（当前已消耗{pct}层）〕')
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6ab3168d/8c0ec8c0d16f2e0a842de6c7765a9fe1.png')
        .handle((card, event) => {
            const { cmds, execmds, source } = event;
            cmds.getStatus(116122);
            if (source != 116122) return;
            if (card.perCnt % 2 != 0) execmds.getCard(1, { card: 116121 });
            return { triggers: 'trigger', exec: () => card.minusPerCnt() }
        }),

    216131: () => card(650).name('魂魄往而身从之').since('v7.4.0').talent(1).costGeo(2).perCnt(1)
        .description('{action，并将2张【crd211】加入手牌}；装备有此牌的【hro】在场时，使用【crd116132】时，少花费一个[岩元素骰]。（每回合1次）')
        .src('#')
        .handle((card, event) => {
            const { cmds, hcard, isMinusDiceCard } = event;
            cmds.after.getCard(2, { card: 211 }).res;
            if (hcard?.id != 116132 || card.perCnt <= 0) return;
            return { triggers: 'card', minusDiceCard: 1, exec: () => isMinusDiceCard && card.minusPerCnt() }
        }),

    216141: () => card(639).name('大师级的冒险者').since('v7.3.0').talent(0).costGeo(1).anydice(1).perCnt(1)
        .description('{action在敌方场上召唤【smn116145】，并}；装备有此牌的【hro】在场时，我方【hro】使用【ski】时，少花费2个[无色元素骰]（每回合1次），并且我方【hro】使用【ski】后，使敌方场上随机召唤物[可用次数]-1，基于目标召唤物生成一张手牌。；选中目标为【smn116145】时，生成手牌【crd116149】。；选中目标为其他召唤物且其[可用次数]至少为2时，生成手牌【crd116146】。；选中目标为其他召唤物且其[可用次数]少于2时，生成手牌【crd116147】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/12/16/258999284/9192dd9748c13ad690f9266123f0dd15_6814588503380234880.png')
        .handle((card, event) => {
            const { cmds, execmds, trigger, esummons, isMinusDiceSkill, hcard, random } = event;
            cmds.getSummon(116145, { isOppo: true });
            const triggers: Trigger[] = [];
            const isTriggered = card.perCnt > 0;
            if (isTriggered) triggers.push('skilltype1');
            if (trigger == 'after-skilltype1' && esummons.length > 0) {
                triggers.push('after-skilltype1');
                const [summon] = random(esummons);
                summon.minusUseCnt();
                if (summon.id == 116145) execmds.getCard(1, { card: 116149 });
                else if (summon.useCnt >= 2) execmds.getCard(1, { card: 116146 });
                else execmds.getCard(1, { card: 116147 });
            }
            return {
                triggers,
                minusDiceSkill: isCdt(isTriggered, { skilltype1: [0, 2, 0] }),
                exec: () => trigger == 'skilltype1' && isMinusDiceSkill && !hcard && card.minusPerCnt(),
            }
        }),

    217011: () => card(107).name('飞叶迴斜').offline('v1').talent(1)
        .costDendro(3, 'v3.4.0', 'vlatest').costDendro(4, 'v6.3.0').perCnt(1)
        .description('{action}；装备有此牌的【hro】使用了【ski】的回合中，我方角色的技能引发[草元素相关反应]后：造成1点[草元素伤害]。（每回合1次）')
        .src('https://patchwiki.biligame.com/images/ys/0/01/6f79lc4y34av8nsfwxiwtbir2g9b93e.png'),

    217021: () => card(108).name('眼识殊明').since('v3.6.0').offline('v3').talent(1).costDendro(3).costDendro(4, 'v6.7.0')
        .description('{action}；装备有此牌的【hro】在附属【sts117021】期间，进行[重击]时少花费1个[无色元素骰]。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/04/11/12109492/e949b69145f320ae71ce466813339573_5047924760236436750.png')
        .handle((_, event) => {
            const { isChargedAtk, hero } = event;
            if (isChargedAtk && hero.heroStatus.has(117021)) {
                return { triggers: 'skilltype1', minusDiceSkill: { skilltype1: [0, 1, 0] } }
            }
        }),

    217031: () => card(109).name('心识蕴藏之种').since('v3.7.0').offline('v4').talent(3).costDendro(3).energy(2)
        .description('{action}；装备有此牌的【hro】在场时，根据我方队伍中存在的元素类型提供效果：；‹3火元素›：【sts117032】在场时，自身受到元素反应触发【sts117031】的敌方角色，所受【sts117031】的[穿透伤害]改为[草元素伤害];；‹4雷元素›：【sts117032】入场时，使当前对方场上【sts117031】的[可用次数]+1;；‹2水元素›：装备有此牌的【hro】所生成的【sts117032】初始[持续回合]+1。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/013c862d1c89850fb23f26763f601b11_823565145951775374.png'),

    217041: () => card(110).name('慈惠仁心').since('v4.1.0').offline('v2').talent(1).costDendro(3)
        .description('{action}；装备有此牌的【hro】生成的【smn117041】，在[可用次数]仅剩余最后1次时造成的伤害和治疗各+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/09/25/258999284/2b762e3829ac4a902190fde3e0f5377e_8510806015272134296.png'),

    217051: () => card(111).name('在地为化').since('v4.2.0').offline('v2').talent(2).costDendro(4).energy(2)
        .description('{action}；装备有此牌的【hro】在场，【sts117053】触发治疗效果时：生成1个出战角色类型的元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/11/08/258999284/aa3ad0a53cd667f9d6e5393214dfa09d_9069092032307263917.png'),

    217061: () => card(293).name('正理').since('v4.3.0').offline('v5').talent(2).costDendro(3).energy(2)
        .description('{action}；装备有此牌的【hro】使用【ski】时，如果消耗了[持续回合]至少为1的【sts117061】，则总是附属[持续回合]为3的【sts117061】，并且抓1张牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/1ea58f5478681a7975c0b79906df7e07_2030819403219420224.png')
        .handle((_, event) => {
            if (!event.hero?.heroStatus.has(117061)) return;
            event.execmds.getCard(1);
            return { triggers: 'skilltype3' }
        }),

    217071: () => card(340).name('沿途百景会心').since('v4.5.0').offline('v3').talent(1).costDendro(3).perCnt(1)
        .description('{action}；装备有此牌的【hro】为出战角色，我方进行「切换角色」行动时：少花费1个元素骰。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/d00693f2246c912c56900d481e37104a_1436874897141676884.png')
        .handle((card, event) => {
            if (card.perCnt <= 0 || event.switchHeroDiceCnt == 0) return;
            return {
                triggers: 'minus-switch-from',
                minusDiceHero: 1,
                exec: () => card.minusPerCnt(),
            }
        }),

    217081: () => card(376).name('预算师的技艺').since('v4.7.0').offline('v5').talent(1).costDendro(3).perCnt(1)
        .description('{action}；装备有此牌的【hro】在场时，我方触发【sts117082】的效果后：将1张所[舍弃]卡牌的复制加入你的手牌。如果该牌为「场地」牌，则使本回合中我方下次打出「场地」时少花费2个元素骰。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/10ea9432a97b89788ede72906f5af735_8657249785871520397.png'),

    217091: () => card(457).name('夜域赐礼·索报皆偿').since('v5.4.0').talent().costDendro(1).perCnt(1)
        .description('装备有此牌的【hro】切换至前台或使用【ski,1】时：若我方手牌不多于对方，则窃取1张[当前元素骰费用]最高的对方手牌，然后对手抓1张牌。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/02/11/258999284/a47cc0e0df6da9b518948c51861e73ab_5159453302126122992.png')
        .handle((card, event) => {
            const { hcardsCnt, ehcardsCnt, execmds } = event;
            if (card.perCnt <= 0 || ehcardsCnt == 0 || hcardsCnt > ehcardsCnt) return;
            execmds.stealCard(1, CMD_MODE.HighHandCard).getCard(1, { isOppo: true });
            return { triggers: ['switch-to', 'skilltype2'], exec: () => card.minusPerCnt() }
        }),

    217101: () => card(464).name('茉洁香迹').since('v5.5.0').talent().costDendro(2).costDendro(1, 'v5.8.0').perCnt(1).tag(CARD_TAG.Enchant)
        .description('所附属角色造成的[物理伤害]变为[草元素伤害]。；装备有此牌的【hro】「普通攻击」后：我方最高等级的「柔灯之匣」立刻行动1次。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/6417278fc4d517b03f1373a6579cf9f2_7434922514757306138.png')
        .handle((card, event) => {
            const { hero, summons, execmds } = event;
            const res = { attachEl: ELEMENT_TYPE.Dendro };
            if (card.perCnt <= 0) return res;
            const smnIds = summons.filter(smn => getHidById(smn.id) == hero.id).map(s => s.id);
            if (smnIds.length == 0) return res;
            execmds.summonTrigger({ selectSummon: Math.max(...smnIds) });
            return { ...res, triggers: 'after-skilltype1', exec: () => card.minusPerCnt() }
        }),

    217111: () => card(588).name('「唇啊，为我纺出歌与吟哦」').since('v6.6.0').talent(1).costDendro(3).perCnt(1)
        .description('{action}；【我方触发绽放和月绽放后：】治疗我方受伤最多的角色2点。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/05/16/258999284/dae5442cb7c3d404c2706842ca6894e3_8136325975256729805.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            event.execmds.heal(2, { target: CMD_MODE.MaxHurt });
            return { triggers: ['Bloom', 'LunarBloom'], exec: () => card.minusPerCnt() }
        }),

    217121: () => card(599).name('决胜于逆转之时').since('v6.7.0').talent().costDendro(3).perCnt(2)
        .description('{quick}；〔*[card]生成3张【crd117121】，均匀地置入我方牌组中，并赋予我方手牌和牌组中所有【crd117121】【sts202】。〕；【我方〖hro〗使用〖rsk17126〗造成伤害后：】抓1张牌，并赋予我方手牌和牌组中所有【crd117121】【sts202】。（每回合2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/06/30/258999284/42cf05746d216a38e81d886eff64918a_6038344607282951759.png')
        .handle((card, event) => {
            const { cmds, skill, execmds } = event;
            cmds.addCard(3, 117121, { isRandom: false })
                .getStatus(202, { card: 117121, mode: CMD_MODE.AllPileCard })
                .getStatus(202, { card: 117121, mode: CMD_MODE.AllHandCards });
            if (skill?.id != 17126 || card.perCnt <= 0) return;
            execmds.getCard(1)
                .getStatus(202, { card: 117121, mode: CMD_MODE.AllPileCard })
                .getStatus(202, { card: 117121, mode: CMD_MODE.AllHandCards });
            return { triggers: 'dmg', exec: () => card.minusPerCnt() }
        }),

    221011: () => card(112).name('冰萤寒光').since('v3.7.0').offline('v3').talent(1).costCryo(3)
        .description('{action}；装备有此牌的【hro】使用技能后：如果【smn121011】的[可用次数]被叠加到超过上限，则造成2点[冰元素伤害]。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/a6d2ef9ea6bacdc1b48a5253345986cd_7285265484367498835.png')
        .handle((card, event) => {
            const { summons, trigger } = event;
            const summon = summons.get(121011);
            if (summon && ['skilltype1', 'skilltype2'].includes(trigger)) {
                const cnt = +trigger.slice(-1);
                if (summon.useCnt + cnt > summon.maxUse) card.setPerCnt(-1);
                else card.setPerCnt();
            }
        }),

    221021: () => card(294).name('苦痛奉还').since('v4.3.0').offline('v5').talent(-3).costSame(3).tag(CARD_TAG.Barrier).perCnt(1)
        .description('我方出战角色为【hro】时，才能打出：入场时，生成3个【hro】当前元素类型的元素骰。；角色受到至少为3点的伤害时：抵消1点伤害，然后根据【hro】的形态对敌方出战角色附属【sts121022】或【sts121022,1】。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/b053865b60ec217331ea86ff7fb8789c_3260337021267875040.png')
        .handle((card, event) => {
            const { hero, restDmg, cmds } = event;
            if (restDmg > -1) {
                if (restDmg < 3 || card.perCnt <= 0) return;
                return { restDmg: restDmg - 1, statusOppo: hero.element == ELEMENT_TYPE.Cryo ? 121022 : 163011, exec: () => card.minusPerCnt() }
            }
            cmds.getDice(3, { element: hero.element });
        }),

    221031: () => card(325).name('严霜棱晶').since('v4.4.0').talent(-3).costCryo(1)
        .description('我方出战角色为【hro】时，才能打出：使其附属【sts121034】。；装备有此牌的【hro】触发【sts121034】后：对敌方出战角色附属【sts121022】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/27/258999284/71d1da569b1927b33c9cd1dcf04c7ab1_880598011600009874.png')
        .handle(() => ({ status: 121034 })),

    221041: () => card(400).name('冰雅刺剑').since('v4.8.0').talent(1).costCryo(3)
        .description('{action}；【装备有此牌的〖hro〗触发〖ski,3〗后：】使敌方出战角色的【sts122】层数翻倍。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/a0597437167a2f8b5637ae66b393bd84_1668427359164092344.png'),

    221051: () => card(600).name('流变的绘形').since('v6.7.0').talent().costCryo(1).perCnt(1)
        .description('{quick}；〔*[card]生成1张【crd121051】加入手牌。〕；我方打出【crd121051】后，生成2层【sts203】。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/07/01/258999284/c9561f13b3e6c83f276b10dcf4a2f891_5682917410545754438.png')
        .handle((card, event) => {
            const { hcard, cmds } = event;
            cmds.getCard(1, { card: 121051 });
            if (card.perCnt <= 0 || hcard?.id != 121051) return;
            return { triggers: 'card', status: [[203, 2]], exec: () => card.minusPerCnt() }
        }),

    222011: () => card(113).name('百川奔流').offline('v1').talent(3).costHydro(4).energy(3)
        .description('{action}；装备有此牌的【hro】施放【ski】时：使我方所有召唤物[可用次数]+1。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/07/183046623/b1a0f699a2168c60bc338529c3dee38b_3650391807139860687.png'),

    222021: () => card(114).name('镜锢之笼').offline('v3').talent(1).costHydro(3).costHydro(4, 'v4.2.0')
        .description('{action}；装备有此牌的【hro】生成的【sts122021】获得以下效果：；初始[持续回合]+1，并且会使所附属角色受到的[水元素伤害]+1。')
        .description('{action}；装备有此牌的【hro】生成的【sts122021】获得以下效果：；初始[持续回合]+1，并且会使所附属角色切换到其他角色时元素骰费用+1。', 'v4.8.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/12109492/b0294bbab49b071b0baa570bc2339917_4550477078586399854.png'),

    222031: () => card(353).name('暗流涌动').since('v4.6.0').offline('v5').talent().costHydro(1)
        .description('【入场时：】如果装备有此牌的【hro】已触发过【sts122031】，则在对方场上生成【sts122033】。；装备有此牌的【hro】被击倒或触发【sts122031】时：在对方场上生成【sts122033】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/1dc62c9d9244cd9d63b6f01253ca9533_7942036787353741713.png')
        .handle((_, event) => {
            const { hero, execmds } = event;
            execmds.getStatus(122033, { isOppo: true });
            return { triggers: 'will-killed', statusOppo: isCdt(!hero.heroStatus.has(122031), 122033) }
        }),

    222041: () => card(377).name('无光鲸噬').since('v4.7.0').talent(1).costHydro(4).perCnt(1)
        .description('{action}；装备有此牌的【hro】使用【ski】[舍弃]1张手牌后：治疗此角色，其数值等同于所[舍弃]手牌的[当前元素骰费用]。（每回合1次）')
        .description('{action}；装备有此牌的【hro】使用【ski】[舍弃]1张手牌后：治疗此角色该手牌元素骰费用的点数。（每回合1次）', 'v6.4.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/6c8ce9408dc45b74242f45fb45c2e5d0_4468452485234515493.png'),

    222051: () => card(412).name('轻盈水沫').since('v5.0.0').offline('v4').talent(1).costHydro(3).perCnt(1)
        .description('{action}；装备有此牌的【hro】在场，我方使用「特技」时：少花费1个元素骰。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/08/27/258999284/b95574484dca95f9e3a11750c6b3058a_7054619643283816743.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            return {
                triggers: isCdt(event.isMinusDiceSkill, ['vehicle', 'other-vehicle']),
                minusDiceSkill: { skilltype5: [0, 0, 1], isAll: true },
                exec: () => card.minusPerCnt(),
            }
        }),

    222061: () => card(526).name('汇流').since('v6.1.0').talent().costHydro(2)
        .description('{quick，使其附属【sts222062】。}；装备有此牌的【hro】在场时，我方宣布结束后，如果所附属角色生命值不低于3，则所附属角色受到2点[穿透伤害]，召唤1个独立的【smn122061】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/10/21/258999284/3280d5cf9ecdd8f5df379683bdf4c417_4859183962332045900.png')
        .handle((_, event) => {
            const { hero: { hp, hidx }, summons, cmds, execmds } = event;
            cmds.getStatus(222062);
            if (hp < 3 || summons.length == MAX_SUMMON_COUNT) return;
            execmds.attack(2, DAMAGE_TYPE.Pierce, { hidxs: hidx, isOppo: false });
            let summon = 122061;
            while (summons.has(summon)) ++summon;
            execmds.getSummon(summon);
            return { triggers: 'end-phase' }
        }),

    222071: () => card(549).name('亡水溢流').since('v6.3.0').talent().costHydro(1)
        .description('{quick。}；【入场时：】生成手牌【crd124051】。；装备有此牌的【hro】在场时，我方使用【crd124051】后，治疗我方受伤最多的角色1点。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/01/12/258999284/d379b7969a4837e36670611756e23e38_7494165190112208048.png')
        .handle((_, event) => {
            const { cmds, execmds, hcard } = event;
            cmds.getCard(1, { card: 124051 });
            if (hcard?.id != 124051) return;
            execmds.heal(1, { target: CMD_MODE.MaxHurt });
            return { triggers: 'card' }
        }),

    222081: () => card(613).name('诡谲恶浪').since('v7.0.0').talent().costHydro(1).perCnt(3)
        .description('{quick。}；【hro】或【smn122082】造成伤害后，治疗我方生命值最低的魔物1点。（每回合3次）')
        .description('{quick。}；【hro】或【smn122082】造成伤害后，治疗我方受伤最多的魔物1点。（每回合3次）', 'v7.1.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/08/12/258999284/06e9bc1e55b9a7d38dd03bd457723e1b_6340162322450330111.png')
        .handle((card, event, ver) => {
            const { source, execmds, heros } = event;
            if (card.perCnt <= 0 || source != getHidById(card.id) && source != 122082) return;
            execmds.heal(1, {
                hidxs: ver.lt('v7.1.0') ?
                    heros.getMaxHurtHidxs({ cdt: h => h.tags.includes(HERO_TAG.Monster) }) :
                    heros.getMinHpHidxs({ cdt: h => h.tags.includes(HERO_TAG.Monster) })
            });
            return { triggers: 'dmg', exec: () => card.minusPerCnt() }
        }),

    223011: () => card(115).name('悉数讨回').offline('v2').talent(1).costPyro(3)
        .description('{action}；装备有此牌的【hro】生成的【sts123011】获得以下效果：；初始[可用次数]+1，并且使所附属角色造成的[物理伤害]变为[火元素伤害]。')
        .src('https://patchwiki.biligame.com/images/ys/4/4b/p2lmo1107n5nwc2pulpjkurlixa2o4h.png'),

    223021: () => card(116).name('烬火重燃').since('v3.7.0').offline('v1').talent().costPyro(2)
        .description('【入场时：】如果装备有此牌的【hro】已触发过【sts123022】，就立刻弃置此牌，为角色附属【sts123024】。；装备有此牌的【hro】触发【sts123022】时：弃置此牌，为角色附属【sts123024】。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/c065153c09a84ed9d7c358c8cc61171f_8734243408282507546.png')
        .handle((card, event) => {
            const { heros, trigger } = event;
            if (!heros.get(card.userType as number)?.heroStatus.has(123022) || trigger == 'will-killed') {
                return { triggers: 'will-killed', status: 123024, isDestroy: true }
            }
        }),

    223031: () => card(295).name('魔蝎烈祸').since('v4.3.0').offline('v4').talent(2).costPyro(3).energy(2)
        .description('{action}；装备有此牌的【hro】在场，我方使用【rsk1230311】击倒敌方角色后：将一张【crd123031】加入手牌。；【回合结束时：】生成1层【sts123032】、')
        .description('{action}；装备有此牌的【hro】生成的【smn123031】在【hro】使用过「普通攻击」或「元素战技」的回合中，造成的伤害+1。；【smn123031】的减伤效果改为每回合至多2次。', 'v5.1.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/12/258999284/031bfa06becb52b34954ea500aabc799_7419173290621234199.png')
        .handle((_, event, ver) => {
            if (ver.lt('v5.1.0') && !ver.isOffline) return;
            const { skill, trigger, execmds } = event;
            const triggers: Trigger[] = ['phase-end'];
            if (skill?.id == 1230311) triggers.push('kill');
            if (trigger == 'kill') execmds.getCard(1, { card: 123031 });
            else execmds.getStatus(123032);
            return { triggers }
        }),

    223041: () => card(354).name('熔火铁甲').since('v4.6.0').talent().costPyro(1).perCnt(1)
        .description('【入场时：】对装备有此牌的【hro】[附着火元素]。；我方除【sts123041】以外的[护盾]状态或[护盾]出战状态被移除后：装备有此牌的【hro】附属2层【sts123041】。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/c6d40de0f6da94fb8a8ddeccc458e5f0_8856536643600313687.png')
        .handle((_, { selectHeros: [hidxs], cmds }) => cmds.attach({ element: ELEMENT_TYPE.Pyro, hidxs }).res),

    223051: () => card(511).name('罔极盛怒').since('v6.0.0').talent().costPyro(1).perCnt(1)
        .description('{quick。}；【敌方打出名称不存在于本局最初牌组的牌时：】所附属角色获得1点[充能]，下次造成的伤害+1。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/09/08/258999284/76f9128c521d0057c10b2fbdc225e580_588508008413011306.png')
        .handle((card, event) => {
            const { hcard, eplayerInfo: { initCardIds }, execmds } = event;
            if (card.perCnt <= 0 || !hcard || initCardIds.includes(hcard.id)) return;
            execmds.getEnergy(1).getStatus(223052);
            return { triggers: 'ecard', exec: () => card.minusPerCnt() }
        }),

    223061: () => card(560).name('「焰主之祝」').since('v6.4.0').talent(2).costPyro(3).energy(2)
        .description('{action}；我方【sts123061】触发时，额外[舍弃]1张随机手牌，【sts123061】造成的伤害额外提高，其数值等同于所[舍弃]手牌的[当前元素骰费用]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/22fa99041f45edbc6ca1e993dff5b20d_2174297160903554864.png'),

    224011: () => card(117).name('汲能棱晶').since('v3.7.0').offline('v2').talent(-3).event(true).costElectro(2).costElectro(3, 'v4.2.0')
        .description('[战斗行动]：我方出战角色为【hro】时，治疗该角色3点，并附属【sts124014】。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/3257a4da5f15922e8f068e49f5107130_6618336041939702810.png')
        .handle((_, event) => (event.cmds.heal(3), { status: 124014 })),

    224021: () => card(296).name('悲号回唱').since('v4.3.0').talent(1).talent(-1, 'v4.4.0').costElectro(3).costSame(0, 'v4.4.0').perCnt(1)
        .description('{action}；装备有此牌的【hro】在场，附属有【sts124022】的敌方角色受到伤害时：我方抓1张牌。（每回合1次）')
        .description('装备有此牌的【hro】在场，附属有【sts124022】的敌方角色受到伤害时：我方抓1张牌。（每回合1次）', 'v4.4.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/05/258999284/2dd249ed58e8390841360d901bb0908d_4304004857878819810.png')
        .handle((card, event) => {
            if (card.perCnt <= 0) return;
            const { dmg, eheros, execmds } = event;
            const ehero = eheros.find(h => h.heroStatus.has(124022));
            if (!ehero || dmg[ehero.hidx] < 0) return;
            execmds.getCard(1);
            return { triggers: 'getdmg-oppo', exec: () => card.minusPerCnt() }
        }),

    224031: () => card(326).name('明珠固化').since('v4.4.0').offline('v3').talent(-3).costSame(0)
        .description('我方出战角色为【hro】时，才能打出：入场时，使【hro】附属[可用次数]为1的【sts124032】\\；如果已附属【sts124032】，则使其[可用次数]+1。；装备有此牌的【hro】所附属的【sts124032】抵消召唤物造成的伤害时，改为每回合2次不消耗[可用次数]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/25/258999284/ec966272143de66e191950a6016cf14f_3693512171806066057.png')
        .handle((_, event) => ({ status: [[124032, true, (event.hero.heroStatus.getUseCnt(124032)) + 1]] })),

    224041: () => card(341).name('雷萤浮闪').since('v4.5.0').offline('v4').talent(1).costElectro(3).perCnt(1)
        .description('{action}；装备有此牌的【hro】在场时，我方选择行动前：如果【smn124041】的[可用次数]至少为3，则【smn124041】立刻造成1点[雷元素伤害]。（需消耗[可用次数]，每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/adf954bd07442eed0bc3c77847c2d727_1148348250566405252.png'),

    224051: () => card(378).name('亡雷凝蓄').since('v4.7.0').talent().costElectro(1)
        .description('【入场时：】生成1张【crd124051】，置入我方手牌。；装备有此牌的【hro】在场时，我方打出【crd124051】后：抓1张牌，然后生成1张【crd124051】，随机置入我方牌库中。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/5138e59de35ef8ede3a26540a7b883e0_5065992084832534424.png')
        .handle((_, event) => {
            const { hcard, cmds, execmds } = event;
            cmds.getCard(1, { card: 124051 });
            if (hcard?.id == 124051) execmds.getCard(1).addCard(1, 124051);
            return { triggers: 'card' }
        }),

    224061: () => card(424).name('侵雷重闪').since('v5.1.0').offline('v5').talent().costElectro(1)
        .description('【入场时：】如果装备有此牌的【hro】已触发过【sts124061】，则使敌方出战角色失去1点[充能]。；装备有此牌的【hro】被击倒或触发【sts124061】时：弃置此牌，使敌方出战角色失去1点[充能]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/caa9283f50c2093abad5c6ba1bf73335_6393422977381042780.png').
        handle((card, event) => {
            const { heros, slotUse, trigger, cmds, execmds } = event;
            if (!heros.get(card.userType as number)?.heroStatus.get(124061) || trigger == 'will-killed') {
                cmds.getEnergy(-1, { isOppo: true });
                execmds.addCmds(cmds);
                return { triggers: 'will-killed', isDestroy: !slotUse }
            }
        }),

    225011: () => card(118).name('机巧神通').offline('v3').talent(1).costAnemo(3)
        .description('{action}；装备有此牌的【hro】施放【ski】后，我方切换到后一个角色；施放【ski,2】后，我方切换到前一个角色。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/06/12109492/29356bd9bc7cbd8bf4843d6725cb8af6_6954582480310016602.png'),

    225021: () => card(297).name('毁裂风涡').since('v4.3.0').offline('v4').talent(1).costAnemo(3).perCnt(1)
        .description('{action}；装备有此牌的【hro】在场时，敌方出战角色所附属的【sts125021】状态被移除后：对下一个敌方后台角色附属【sts125021】。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/2832d884a3a931ecf486c2259908f41b_7125699530621449061.png'),

    225031: () => card(379).name('亡风啸卷').since('v4.7.0').talent().costAnemo(1)
        .description('【入场时：】生成1张【crd124051】，置入我方手牌。；装备有此牌的【hro】在场时，我方打出【crd124051】后：本回合中，我方下次切换角色后，生成1个出战角色类型的元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/fe1743d31d026423617324d6c74ff0af_8502180086842896297.png')
        .handle((_, event) => {
            const { hcard, cmds, execmds } = event;
            cmds.getCard(1, { card: 124051 });
            if (hcard?.id == 124051) execmds.getStatus(125032);
            return { triggers: 'card' }
        }),

    225041: () => card(601).name('「曾如孤风阻隔黑灾蔓延…」').since('v6.7.0').talent(1).costAnemo(3)
        .description('{action}；【行动阶段开始时：】如果敌方手牌数量大于等于7，则敌方出战角色附属1层【sts210】\\；如果我方手牌数量大于等于7，则我方出战角色附属2层【sts210】\。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/06/30/258999284/ae270943b50d43d4ed463cb9e4e68901_4462977798772855044.png')
        .handle((_, event) => {
            const { hcardsCnt, ehcardsCnt, execmds } = event;
            if (ehcardsCnt >= 7) execmds.getStatus(210, { isOppo: true });
            if (hcardsCnt >= 7) execmds.getStatus([[210, 2]]);
            return { triggers: 'phase-start' }
        }),

    226011: () => card(119).name('重铸：岩盔').offline('v2').talent(2).costGeo(4).energy(2)
        .description('{action}；装备有此牌的【hro】击倒敌方角色后：【hro】重新附属【sts126011】和【sts126012】。')
        .src('https://patchwiki.biligame.com/images/ys/9/9f/ijpaagvk7o9jh1pzb933vl9l2l4islk.png')
        .handle((card, event) => {
            const { skill, hero, execmds } = event;
            if (getHidById(skill?.id) != card.userType || !hero) return;
            execmds.getStatus([126011, 126012], { hidxs: hero.hidx });
            return { triggers: 'kill' }
        }),

    226022: () => card(298).name('晦朔千引').since('v4.3.0').offline('v5').talent(-3).event(true).costSame(2)
        .description('[战斗行动]：我方出战角色为【hro】时，对该角色打出。使【hro】附属【sts126022】，然后生成每种我方角色所具有的元素类型的元素骰各1个。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/5fd09f6cb9ecdc308105a2965989fdec_6866194267097059630.png')
        .handle((_, event) => {
            const { heros, cmds } = event;
            const element = [...new Set(heros.map(h => h.element))];
            cmds.getDice(element.length, { element });
            return { status: 126022 }
        }),

    226031: () => card(437).name('异兽侵蚀').since('v5.2.0').talent(1).costGeo(4).costGeo(3, 'v7.1.0')
        .description('{action}；装备有此牌的【hro】在场时，对方的【sts126031】最多可叠加到5次，并且所附属角色不在后台时也会生效。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/11/18/258999284/e61044db77d2bee655c1d045df887554_5793154205438411376.png')
        .handle((_, event) => {
            const { eheros, slotUse } = event;
            if (slotUse) eheros.forEach(h => h.heroStatus.forEach(sts => sts.id == 126031 && (sts.maxCnt = 5)));
        }),

    226041: () => card(538).name('「曾如磐石抵挡黑水奔流…」').since('v6.2.0').talent(-2).costGeo(1)
        .description('[战斗行动]：我方出战角色为【hro】时，装备此牌。；【〔*[card]打出或〕行动阶段开始时：】使【hro】[附着岩元素]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/87b4c310a1664f9d045b4c81c25f6a6b_1456727995441309352.png')
        .handle((_, event) => {
            const { cmds, execmds, hidx } = event;
            cmds.attach({ element: ELEMENT_TYPE.Geo, hidxs: hidx });
            execmds.addCmds(cmds);
            return { triggers: 'phase-start' }
        }),

    226051: () => card(589).name('重力场域').since('v6.6.0').talent().costGeo(1).perCnt(2)
        .description('{quick}；【任意阵营宣布结束后：】该阵营切换至下一名角色。；我方角色[下落攻击]造成的伤害+1。（每回合2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/05/18/258999284/4d571dba6c3993cdf97cd6930185c028_3454251260316609625.png')
        .handle((card, event) => {
            const { execmds, trigger, phase, ephase, isFirst } = event;
            if (trigger == 'any-end-phase') {
                execmds.switchAfter(phase == ephase ? isFirst : ephase == PHASE.ACTION_END);
                return { triggers: trigger }
            }
            if (card.perCnt <= 0) return;
            return { triggers: ['fallatk', 'other-fallatk'], addDmgCdt: 1, exec: () => card.minusPerCnt() }
        }),

    227011: () => card(120).name('孢子增殖').offline('v1').talent(1).costDendro(3)
        .description('{action}；装备有此牌的【hro】可累积的「【sts127011】」层数+1。')
        .src('https://patchwiki.biligame.com/images/ys/4/41/bj27pgk1uzd78oc9twitrw7aj1fzatb.png'),

    227021: () => card(380).name('万千子嗣').since('v4.7.0').talent().costDendro(2)
        .description('【入场时：】生成4张【crd127021】，随机置入我方牌库。；装备有此牌的【hro】在场时，我方【smn127022】造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/37bdaf8745b1264fdac723555ba2938b_177410860486747187.png')
        .handle((_, event) => {
            const { isSummon, cmds } = event;
            const isAddDmg = [127022, 127023, 127024, 127025].includes(isSummon);
            cmds.addCard(4, 127021);
            return { triggers: 'dmg', addDmgCdt: isCdt(isAddDmg, 1) }
        }),

    227031: () => card(425).name('灵蛇旋嘶').since('v5.1.0').offline('v4').talent(1).costDendro(3)
        .description('{action}；装备有此牌的【hro】在场，我方装备了【crd127032】的角色切换至出战时：造成1点[草元素伤害]。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/6f6a41cd2ca30f56ff066b73a5be903d_3952798209334004681.png'),

    227041: () => card(497).name('饕噬尽吞').since('v5.8.0').talent().costDendro(1).perCnt(1)
        .description('{quick，敌方抓1张牌，然后我方窃取1张[当前元素骰费用]最高的对方手牌。}；【我方打出名称不存在于本局最初牌组的牌时：】触发【ski,3】1次。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/840ad57e6a3de504c1a18dd0511e172b_8571717521108052350.png')
        .handle((card, event) => {
            const { cmds, hcard, playerInfo: { initCardIds } } = event;
            cmds.getCard(1, { isOppo: true }).stealCard(1, CMD_MODE.HighHandCard);
            if (card.perCnt <= 0 || initCardIds.includes(hcard?.id ?? 0)) return;
            return { triggers: 'card', isAddTask: true, isTrigger: true, exec: () => card.minusPerCnt() }
        }),

    227051: () => card(575).name('亡草蔽日').since('v6.5.0').talent().costDendro(1).perCnt(1)
        .description('{quick。}；【我方打出或[舍弃]〖crd124051〗时：】抓1张牌。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/09/80663279/a4db74c92acff5c8d52ca0ab8c129c3d_5902273944150136351.png')
        .handle((card, event) => {
            const { execmds, hcard } = event;
            if (card.perCnt <= 0 || hcard?.id != 124051) return;
            execmds.getCard(1);
            return { triggers: ['card', 'discard'], exec: () => card.minusPerCnt() }
        }),

    211: () => card().name('月笼协奏').event().costGeo(2)
        .description('召唤【smn212】。若我方场上已有【smn212】，则使其效果量+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/09/23/258999284/608c8d156b641a5e7de9bdd82659af05_4109359333932692198.png')
        .handle((_, event) => {
            const smn = event.summons.get(212);
            return { summon: 212, exec: () => smn && ++smn.damage }
        }),

    111152: () => card().name('鎏金殿堂').food().costSame(0).canSelectHero(1).from(111159)
        .description('本回合中，目标角色下次造成的伤害+2。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/580bf9ad8a0740c862ec139ade2f6502_3043773548057772681.png')
        .handle(() => ({ status: 111156 })),

    111153: () => card().name('雾凇秋分').food().costSame(0).canSelectHero(1).from(111159)
        .description('治疗目标角色1点，目标角色获得1点额外最大生命值。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/4cb5348bd0c8e2e9bd86d64919ece76d_7848629561319217011.png')
        .handle((_, { cmds }) => cmds.heal(1, { isOrder: true }).addMaxHp(1)),

    111154: () => card().name('白浪拂沙').food().costAny(2).from(111159)
        .description('所有我方角色获得【sts303300】，并且下次使用技能时少花费1个元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/860fd1b482bab0a1c41200746e15b3f9_153850858932718998.png')
        .handle((_, { heros }) => ({ status: 111157, hidxs: heros.allHidxs(), isValid: heros.every(h => !h.heroStatus.has(303300)) })),

    111155: () => card().name('一捧绿野').food().costSame(1).from(111159)
        .description('所有我方角色获得【sts303300】，并且下次造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/05ba7055801f1330d76868498955136f_9010930954713123392.png')
        .handle((_, { heros }) => ({ status: 111158, hidxs: heros.allHidxs(), isValid: heros.every(h => !h.heroStatus.has(303300)) })),

    111159: () => card().name('全频谱多重任务厨艺机关').place().costSame(0)
        .description('【任意一方触发[冰元素相关反应]后：】从【crd111152】、【crd111153】、【crd111154】、【crd111155】中随机生成1张手牌。；[可用次数]：2')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/3533a71348b9aebfd3610469994d540c_2300129169062275237.png'),

    111161: () => card().name('诸武相授').event().costSame(0).canSelectHero(1).userType()
        .description('我方【hro】附属【sts111162】。；【回合开始或我方执行切换后：】[舍弃]此牌，获得1点*[蛇之狡谋]。')
        .description('我方【hro】附属【sts111162】，并且下次造成的伤害+1。；【回合开始或我方执行切换后：】[舍弃]此牌，获得1点*[蛇之狡谋]。', 'v6.6.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/01/12/258999284/fcacf7404126d41f650f07291464c42f_7342403777055892176.png')
        .handle((card, event, ver) => {
            const { cmds, execmds, heros } = event;
            const hero = heros.get(card.id);
            if (!hero) return;
            const status = [111162];
            if (ver.lt('v6.6.0')) status.push(111164);
            cmds.getStatus(status, { hidxs: hero.hidx });
            execmds.discard({ card }).getEnergy(1, { hidxs: hero.hidx, isSp: true });
            return { triggers: ['phase-start', 'active-switch'] }
        }),

    111163: () => card().name('虚境裂隙').event(ver => ver.gte('v6.5.0')).costSame(0)
        .description('[战斗行动]：我方手牌中存在[当前元素骰费用]为3的手牌时，[舍弃]1张[当前元素骰费用]为3的手牌，我方【hro】获得2点*[蛇之狡谋]。')
        .description('[舍弃]1张[当前元素骰费用]为3的手牌，我方【hro】获得2点*[蛇之狡谋]。', 'v6.5.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/01/12/258999284/ea0465d67ba6042b24ca003aa9f271d4_6391061726152297915.png')
        .handle((card, event, ver) => {
            const { cmds, heros, hcards } = event;
            if (hcards.every(c => c.currDiceCost != 3)) return { isValid: ver.lt('v6.5.0') }
            const hero = heros.get(card.id);
            cmds.discard({ cnt: 1, card: 3 }).getEnergy(2, { hidxs: hero?.hidx, isSp: true });
            return { notPreview: true }
        }),

    111184: () => card().name('镂骨彻心').event(true).costCryo(3).userType()
        .description('[战斗行动]：【hro】为出战角色时可以使用。；消耗全部【sts111182】，[准备技能]：【rsk11184】。')
        .src('#')
        .handle((card, { hero }) => ({
            status: 111185,
            isValid: hero.id == card.userType,
            exec: () => hero.heroStatus.get(111182)?.dispose(),
        })),

    112113: () => card().name('圣俗杂座').event().costSame(0).canSelectHero(1).userType()
        .description('在「始基力:荒性」和「始基力:芒性」之中，切换【hro】的形态。；如果我方场上存在【smn112111】或【smn112112】，也切换其形态。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/03/258999284/6b2b966c07c54e8d86dd0ef057ae5c4a_6986508112474897949.png')
        .handle((card, event) => {
            const { heros, cmds } = event;
            const hero = heros.get(card.id);
            if (!hero) return;
            const clocal = hero.tags.at(-1);
            const nsummonId = +(clocal == HERO_TAG.ArkheOusia);
            cmds.changeSkill(hero.hidx, 12112 + nsummonId * 10, 1)
                .changeSummon(112111 + (nsummonId ^ 1), 112111 + nsummonId);
            return {
                exec: () => {
                    hero.tags.pop();
                    if (clocal == HERO_TAG.ArkhePneuma) {
                        hero.tags.push(HERO_TAG.ArkheOusia);
                        hero.UI.src = hero.UI.srcs[0];
                    } else {
                        hero.tags.push(HERO_TAG.ArkhePneuma);
                        hero.UI.src = hero.UI.srcs[1];
                    }
                }
            }
        }),

    112131: () => card().name('激愈水球·大').event().costSame(0)
        .description('【抓到此牌时：】治疗我方出战角色3点。生成1张【crd112132】，将其置于对方牌库顶部第2张牌的位置。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/11/19/258999284/47eb08392a0efd5cf6aa29704aa12f38_328269596356756432.png')
        .handle((_, { execmds }) => (execmds.heal(3).addCard(1, 112132, { addTo: 2, isOppo: true }), { triggers: 'getcard' })),

    112132: () => card().name('激愈水球·中').event().costSame(0)
        .description('【抓到此牌时：】对所在阵营的出战角色造成2点[水元素伤害]。生成1张【crd112133】，将其置于对方牌库顶部。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/11/19/258999284/222f333f4beff94cffb0b9f4ece05e17_5182172070860859937.png')
        .handle((_, event) => {
            event.execmds.attack(2, DAMAGE_TYPE.Hydro, { isOppo: false }).addCard(1, 112133, { scope: 1, isOppo: true });
            return { triggers: 'getcard' }
        }),

    112133: () => card().name('激愈水球·小').event().costSame(0)
        .description('【抓到此牌时：】治疗所有我方角色1点，生成【sts112101】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/11/19/258999284/a94874bb8e80358f5354d7d64697366f_2676191020837949319.png')
        .handle((_, event) => {
            const { heros, execmds } = event;
            execmds.heal(1, { hidxs: heros.allHidxs() }).getStatus(112101);
            return { triggers: 'getcard' }
        }),

    112142: () => card().name('咬咬鲨鱼').vehicle().useNightSoul().costSame(0)
        .description('【双方切换角色后，且〖hro〗为出战角色时：】消耗1点「夜魂值」，使敌方出战角色附属【sts112143】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/12/31/258999284/d5b28af6dee07cf37bb2bfaa757a4656_5892221598902559399.png')
        .handle((_, event) => {
            const { hero, trigger, execmds } = event;
            if (trigger == 'switch-oppo' && !hero?.isFront) return;
            execmds.getStatus(112143, { isOppo: true });
            return { triggers: ['switch-to', 'switch-oppo'], isAddTask: true }
        }),

    113131: () => card().name('超量装药弹头').event(true).costPyro(2)
        .description('[战斗行动]：对敌方「出战角色」造成1点[火元素伤害]。；【此牌被[舍弃]时：】对敌方「出战角色」造成1点[火元素伤害]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/9e3f3602c9eb4929bd9713b86c7fc5a1_5877781091007295306.png')
        .handle((_, { cmds }) => (cmds.attack(1, DAMAGE_TYPE.Pyro), { triggers: 'discard' })),

    113154: () => card().name('驰轮车·跃升').vehicle().userType().costAny(3).useCnt(2)
        .description('〔*[card]【此牌被[舍弃]后：】对敌方出战角色造成1点[火元素伤害]。〕；{vehicle}；（仅【hro】可用）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/18/258999284/66a071da9eee7b682d84ec5b16417262_1569763485666904120.png')
        .handle((_, { execmds }) => (execmds.attack(1, DAMAGE_TYPE.Pyro), { triggers: 'discard' })),

    113155: () => card().name('驰轮车·涉渡').vehicle().userType().costAny(2).useCnt(2)
        .description('〔*[card]【此卡牌被打出时：】随机触发我方1个「召唤物」的「结束阶段」效果。〕；{vehicle}；（仅【hro】可用）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/18/258999284/b7987132c27e1baeebf379498453f17f_5843656174627783133.png')
        .handle((_, { cmds }) => (cmds.summonTrigger({ isRandom: true }), { notPreview: true })),

    113156: () => card().name('驰轮车·疾驰').vehicle().userType().costSame(1).useCnt(2)
        .description('〔*[card]【此卡牌可使用次数为0时：】抓4张牌。〕；{vehicle}；（仅【hro】可用）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/18/258999284/31d5b53225a1014c8622d7dc2c9a0493_8192798041035888377.png')
        .handle((card, event) => { card.useCnt == 1 && event.execmds.getCard(4) }),

    114031: () => card().name('雷楔').talent().event(true).userType().costElectro(3)
        .description('[战斗行动]：将【hro】切换到场上，立刻使用【ski,1】。本次【ski,1】会为【hro】附属【sts114032】，但是不会再生成【雷楔】。(【hro】使用【ski,1】时，如果此牌在手中：不会再生成【雷楔】，而是改为[舍弃]此牌，并为【hro】附属【sts114032】)')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/12/12109492/3d370650e825a27046596aaf4a53bb8d_7172676693296305743.png')
        .handle((card, event) => {
            const { heros, cmds } = event;
            const hero = heros.get(card.userType as number);
            if (!hero) return;
            if (!hero.isFront) cmds.switchTo(hero.hidx);
            cmds.useSkill({ skillId: 14032, hidx: hero.hidx });
            return { triggers: 'skilltype2' }
        }),

    115102: () => card().name('竹星').vehicle().costSame(0).useCnt(2)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/e58400e1d1d763da8b03886edd298d0e_3195150843851699982.png'),

    115112: () => card().name('灵枪·仪式杖').vehicle().useNightSoul().costSame(0)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/17/258999284/6ff110643c36e30384bde2805a97ca01_5779765981432713193.png'),

    115113: () => card().name('追影弹').event().costAnemo(3)
        .description('【加入手牌时：】若我方出战角色为火/水/雷/冰，则将此牌转化为对应元素。；【打出或从手牌中[舍弃]此牌时：】优先对敌方出战角色造成1点[风元素伤害]，然后将一张【crd115113】随机放进牌库。')
        .description('【加入手牌时：】若我方出战角色为火/水/雷/冰，则将此牌转化为对应元素。；【打出或[舍弃]此牌时：】优先对敌方出战角色造成1点[风元素伤害]，然后将一张【crd115113】随机放进牌库。', 'v6.1.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/18/258999284/be0fea5e603570c03e7c728698bdd297_5978114668085840517.png')
        .handle((card, event, ver) => {
            const { hero, execmds, cmds, source: isFromPile, trigger } = event;
            const triggers: Trigger[] = [];
            if (ver.lt('v6.1.0') || isFromPile == 0) triggers.push('discard');
            const ncardId = [, 115117, 115115, 115114, 115116][ELEMENT_CODE[hero.element]];
            if (ncardId && trigger == 'getcard') {
                execmds.convertCard(card.entityId, ncardId);
                triggers.push('getcard');
            }
            cmds.attack(1, DAMAGE_TYPE.Anemo, { isPriority: true }).addCard(1, 115113);
            return { triggers, notPreview: true }
        }),

    115114: () => hero1511card(ELEMENT_TYPE.Pyro),

    115115: () => hero1511card(ELEMENT_TYPE.Hydro),

    115116: () => hero1511card(ELEMENT_TYPE.Electro),

    115117: () => hero1511card(ELEMENT_TYPE.Cryo),

    115142: () => card().name('梦见风名物点心').food().costSame(0)
        .description('【此卡牌进入手牌时：】如果我方出战角色生命值大于5，则造成1点[风元素伤害]\\；否则治疗我方出战角色2点。效果结算后抓1张牌，随后弃置此卡牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/09/09/258999284/10fee256b42540197e2bee0fb5748543_6592454758936975147.png')
        .handle((_, event) => {
            const { hero, execmds } = event;
            if (hero.hp >= 5) execmds.attack(1, DAMAGE_TYPE.Anemo);
            else execmds.heal(2);
            execmds.getCard(1);
            return { triggers: 'getcard' }
        }),

    115152: () => card().name('咔库库').vehicle().useNightSoul().costSame(0)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/10/21/258999284/5fab729d51a8343c95a532156451dd47_4245641290755684283.png'),

    115161: () => card().name('呼噜噜秘藏瓶').event(true).costSame(4)
        .description('【〖hro〗切换为出战角色时：】如果敌方出战角色附着有火/水/雷/冰元素，则将此牌转化为对应元素。；[战斗行动]：对敌方出战角色造成2点[风元素伤害]，然后再造成1点[风元素伤害]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/08/12/258999284/339e6668cbed39cafbfa0d0b96b79cda_13305207017533481.png')
        .explain(...Array.from({ length: 4 }, (_, i) => `botcrd11516${i + 2}`))
        .handle((card, event) => {
            const { heros, hidx, eDmgedHero, cmds, execmds } = event;
            cmds.attack(2, DAMAGE_TYPE.Anemo).attack(1, DAMAGE_TYPE.Anemo, { isOrder: true, isPriority: true });
            if (heros[hidx].id != getHidById(card.id)) return;
            const el = eDmgedHero.attachElement[0] as SwirlElementType;
            if (!Object.values(SWIRL_ELEMENT_TYPE).includes(el)) return;
            execmds.convertCard(card.entityId, {
                [PURE_ELEMENT_TYPE.Pyro]: 115162,
                [PURE_ELEMENT_TYPE.Hydro]: 115163,
                [PURE_ELEMENT_TYPE.Electro]: 115164,
                [PURE_ELEMENT_TYPE.Cryo]: 115165,
            }[el]);
            return { triggers: 'switch' }
        }),

    115162: () => hero1516card(ELEMENT_TYPE.Pyro)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/08/12/258999284/cffe3819c8c771f6ffceee5def8ca932_6319301579849036329.png'),

    115163: () => hero1516card(ELEMENT_TYPE.Hydro)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/08/12/258999284/66d8f120d4242c88c308cdf0ab2e3cda_5940582083846420313.png'),

    115164: () => hero1516card(ELEMENT_TYPE.Electro)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/08/12/258999284/98c166acebccea88cd77b047c3c8e954_3497354142532326312.png'),

    115165: () => hero1516card(ELEMENT_TYPE.Cryo)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/08/12/258999284/88e1a7e855964f69025fceb68d97e8aa_2481796959680265379.png'),

    115172: () => card().name('烈风终坠').event().costSame(2)
        .description('为【hro】[挑选]一项技能，在下个回合开始移除我方1个骰子，切换至【hro】，并[准备技能]：；造成6点[风元素伤害]。；或；根据我方角色附属对应的元素附魔。然后[准备技能]：2次「普通攻击」。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/11/03/258999284/e13bd683738a5697118ebe958ee4b079_7571749495080224903.png')
        .handle((_, { cmds }) => cmds.pickCard(2, CMD_MODE.UseCard, { card: [115173, 115174] })),

    115173: () => card().name('四风将起').event().from(115172)
        .description('下个回合开始时，移除我方2个骰子，切换至【hro】，并[准备技能]【rsk15174】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/11/03/258999284/494ce8c7c1b4bd0f86aa5f437a1eee66_53304723714208740.png')
        .handle((card, { heros }) => ({ status: 115175, hidxs: heros.get(card.id)?.hidx })),

    115174: () => card().name('苍噬').event().from(115172)
        .description('下个回合开始时，移除我方2个骰子，切换至【hro】，根据我方角色附属对应的元素附魔，并[准备技能]2次【rsk15175】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/11/03/258999284/62de07782b1c422943504f9ced4788bd_883976770686829755.png')
        .handle((card, { heros }) => ({ status: 115176, hidxs: heros.get(card.id)?.hidx })),

    116081: () => card().name('裂晶弹片').event().costSame(1)
        .description('对敌方「出战角色」造成1点物理伤害，抓1张牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/cab5b83ad4392bcc286804ebc8f664db_6422552968387467695.png')
        .handle((_, { cmds }) => cmds.attack(1, DAMAGE_TYPE.Physical).getCard(1).res),

    116102: () => card().name('冲天转转').vehicle().useNightSoul().costSame(0)
        .description('【附属角色切换至后台时：】消耗1点「夜魂值」，召唤【smn116103】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/17/258999284/cc08c2c835426ea190041ff7be7ff0c9_5886364876079144437.png')
        .handle(() => ({ triggers: 'switch-from', summon: 116103 })),

    116112: () => card().name('刃轮装束').vehicle().useNightSoul().costSame(0).tag(CARD_TAG.Enchant)
        .description('所附属角色造成的[物理伤害]变为[岩元素伤害]。')
        .src('#')
        .handle(() => ({ attachEl: ELEMENT_TYPE.Geo })),

    116121: () => card().name('阿咚').event(true).costSame(2).canSelectHeroOppo(1).from(216121)
        .description('[战斗行动]：选一个敌方角色，对其造成1点[岩元素伤害]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/09/23/258999284/bd0a2b9ad6811f2a1ee38fc63f432225_7561639088179514780.png')
        .handle((_, event) => {
            const { selectHeros, cmds } = event;
            cmds.attack(1, DAMAGE_TYPE.Geo, { hidxs: selectHeros })
        }),

    116132: () => card().name('灵驹飞踏').event(true).costGeo(1).userType()
        .description('【行动阶段开始时：】弃置此牌，调和我方1个元素骰。；[战斗行动]：【hro】为出战角色时可以使用。；【hro】使用技能【rsk16137】。')
        .src('#')
        .handle((card, event) => {
            const { cmds, execmds, hero } = event;
            cmds.useSkill({ skillId: 16137 });
            execmds.discard({ card, mode: CMD_MODE.IsPublic }).changeDice({ cnt: 1, isFront: true });
            return { triggers: 'phase-start', isValid: hero.id == card.userType }
        }),

    116143: () => card().name('露米，以超厉害形态出击！').event().costSame(0)
        .description('我方场上不存在【露米】时可用。；召唤【smn116142】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/12/16/258999284/319b0fadedc2861c7452cc0a451bb378_900135950727484168.png')
        .handle((_, { summons }) => ({ isValid: summons.every(smn => ![116141, 116142].includes(smn.id)), summon: 116142 })),

    116144: () => card().name('露米，以究极厉害形态出击！').event().costSame(0)
        .description('我方场上不存在【露米】时可用。；造成3点[岩元素伤害]。；召唤【smn116141】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/12/16/258999284/05b15ee82e5dcbde2411b153da60e770_4793910023358151275.png')
        .handle((_, event) => {
            const { summons, cmds } = event;
            cmds.attack(3).getSummon(116141);
            return { isValid: summons.every(smn => ![116141, 116142].includes(smn.id)) }
        }),

    116146: () => card().name('友善伙伴').event().costSame(1).canSelectSummon(1)
        .description('选一个我方召唤物，使其[可用次数]+1。然后立刻触发其【结束阶段】效果。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/12/16/258999284/b37e9d197133dfdce33513327a0a75a2_1834779316679691705.png')
        .handle((_, event) => {
            const { selectSummon, cmds } = event;
            cmds.addUseCnt({ summon: selectSummon, ignoreMax: true }).summonTrigger({ selectSummon });
            return { notPreview: true }
        }),

    116147: () => card().name('凶猛伙伴').event().costSame(1)
        .description('召唤【smn116148】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/12/16/258999284/fff5c8ab2aacfaca501e2636859480b8_8437222594087860931.png')
        .handle(() => ({ summon: 116148 })),

    116149: () => card().name('银色豚兽').event().costSame(0)
        .description('召唤【smn116140】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/12/16/258999284/b75e22727bfd6da3c7c149c1d7f1501c_7656320805613181041.png')
        .handle(() => ({ summon: 116140 })),

    117121: () => card().name('诳言之核').event(true).costDendro(5).userType()
        .description('[战斗行动]：【hro】为出战角色时可以使用。；【hro】使用技能：【rsk17126】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/06/30/258999284/030f9d9c43e40c7190ed7d2293da7b03_8316136998653624836.png')
        .handle((card, event) => {
            const { cmds, hero } = event;
            cmds.useSkill({ skillId: 17126 });
            return { isValid: hero.id == card.userType }
        }),

    121051: () => card().name('浮彩').event(true).costCryo(2)
        .description('[战斗行动]：生成2层【sts203】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/07/01/258999284/ff0866241b7bf190e7873c35f53006c5_4940030540452704020.png')
        .handle(() => ({ status: [[203, 2]] })),

    121054: () => card().name('浮彩·冰凌').event().costSame(0)
        .description('【打出〖crd121051〗时：】额外造成1点[冰元素伤害]。（重复选择将使造成的伤害+1）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/07/01/258999284/ff0866241b7bf190e7873c35f53006c5_4940030540452704020.png')
        .handle(() => ({ status: 221052 })),

    121055: () => card().name('浮彩·多重').event().costSame(0)
        .description('【打出〖crd121051〗时：】召唤【smn121052】。（重复选择时将使召唤的【smn121052】造成的伤害+1）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/07/01/258999284/ff0866241b7bf190e7873c35f53006c5_4940030540452704020.png')
        .handle(() => ({ status: 221053 })),

    121056: () => card().name('浮彩·实像').event().costSame(0)
        .description('【打出〖crd121051〗时：】抓1张牌。（重复选择将额外抓1张牌）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/07/01/258999284/ff0866241b7bf190e7873c35f53006c5_4940030540452704020.png')
        .handle(() => ({ status: 221054 })),

    121057: () => card().name('浮彩·支柱').event().costSame(0)
        .description('【打出〖crd121051〗时：】生成1层【sts203】。（重复选择时将额外生成1层【sts203】）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/07/01/258999284/ff0866241b7bf190e7873c35f53006c5_4940030540452704020.png')
        .handle(() => ({ status: 221055 })),

    121058: () => card().name('浮彩·坚冰').event().costSame(0)
        .description('【打出〖crd121051〗时：】使我方出战角色附属1层【sts172】。（重复选择时将额外附属1层【sts172】）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/07/01/258999284/ff0866241b7bf190e7873c35f53006c5_4940030540452704020.png')
        .handle(() => ({ status: 221056 })),

    121059: () => card().name('浮彩·迅影').event().costSame(0)
        .description('【打出〖crd121051〗时：】赋予我方[当前元素骰费用]最高的1张随机手牌【sts202】。（重复选择时将额外赋予1层）')
        .description('打出【crd121051】少花费1个元素骰。（重复选择时将额外少花费1个元素骰）', 'v7.0.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/07/01/258999284/ff0866241b7bf190e7873c35f53006c5_4940030540452704020.png')
        .handle(() => ({ status: 221057 })),

    122051: () => card().name('水泡史莱姆').vehicle().useReadySkill(122053).costSame(0).useCnt(2)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/4135146ec3ade2b16373478d9cc6f4f5_3656451016033618979.png'),

    123031: () => card().name('厄灵·炎之魔蝎').vehicle().costSame(0).tag(CARD_TAG.Barrier).useCnt(1).perCnt(2)
        .description('【所附属角色受到伤害时：】如可能，失去1点[充能]，以抵消1点伤害，然后生成【sts123032】。（每回合至多2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/8bb20558ca4a0f53569eb23a7547bdff_4485030285188835351.png')
        .handle((card, event) => {
            const { hero, restDmg, execmds } = event;
            if (restDmg == -1) return;
            const isBarrier = card.perCnt > 0 && hero.energy > 0;
            if (!isBarrier || restDmg == 0) return;
            execmds.getEnergy(-1, { hidxs: hero.hidx }).getStatus(123032);
            return { restDmg: restDmg - 1, exec: () => card.minusPerCnt() }
        }),

    124051: () => card().name('噬骸能量块').event().costSame(0)
        .description('随机[舍弃]1张[当前元素骰费用]最高的手牌，生成1个我方出战角色类型的元素骰。（每回合最多打出1张）')
        .description('随机[舍弃]1张原本元素骰最高的手牌，生成1个我方出战角色类型的元素骰。如果我方出战角色是「圣骸兽」角色，则使其获得1点[充能]。（每回合最多打出1张）', 'v4.8.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/7cb3ab81a7226897afdff50f4d567c13_7393439119842323642.png')
        .handle((_, event, ver) => {
            const { hero, combatStatus, cmds } = event;
            cmds.discard({ mode: CMD_MODE.HighHandCard, isRandom: true }).getDice(1, { mode: CMD_MODE.FrontHero });
            if (ver.lt('v4.8.0') && hero.tags.includes(HERO_TAG.ConsecratedBeast)) cmds.getEnergy(1);
            return { isValid: !combatStatus.has(124053), cmds, status: 124053, notPreview: true }
        }),

    127021: () => card().name('唤醒眷属').event().costDendro(2)
        .description('【打出此牌或[舍弃]此牌时：】召唤一个独立的【smn127022】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/5c6f5f310243aea5eff849b26dd80269_5016592096671426026.png')
        .handle((_, event) => {
            const { summons } = event;
            if (summons.length == MAX_SUMMON_COUNT) return { isValid: false }
            let summon = 127022;
            while (summons.has(summon)) ++summon;
            return { triggers: 'discard', summon }
        }),

    127032: () => card().name('厄灵·草之灵蛇').vehicle().costSame(0).useCnt(2).perCnt(1)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/3261818320d16e4b8cabb03dbe540914_8652138560686355356.png')
        .handle((card, event) => {
            const { skill, combatStatus, slotUse, talent, hcard, trigger, execmds } = event;
            const hid = getHidById(card.id);
            if (trigger == 'card' && hcard?.id == getTalentIdByHid(hid)) {
                return { triggers: 'card', exec: () => card.perCnt == 0 && card.addPerCnt() }
            }
            if (slotUse || trigger == 'reset') {
                if (!talent && card.perCnt == 1) card.minusPerCnt();
                return;
            }
            if (talent && trigger == 'switch-to') {
                if (card.perCnt <= 0) return;
                execmds.attack(1, DAMAGE_TYPE.Dendro);
                return { triggers: 'switch-to', exec: () => card.minusPerCnt() }
            }
            if (skill?.id != getVehicleIdByCid(card.id) || combatStatus.has(127033)) return { triggers: 'vehicle' }
            return { exec: () => { !talent && card.perCnt == 1 && card.minusPerCnt() } }
        }),

    300006: () => card().name('斗争之火').since('v5.3.0').support().from(330010)
        .description('此牌会记录本回合你对敌方角色造成的伤害，记为「斗志」。；【行动阶段开始时：】若此牌是场上「斗志」最高的斗争之火，则清空此牌的「斗志」，使我方出战角色本回合造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/12/31/258999284/2e88a5df59e2b48de1bc62d60dd1ba5b_5370407805539882566.png'),

    300008: () => card().name('驱逐灾厄').since('v6.2.0').event().from(330012)
        .description('将敌方1张[当前元素骰费用]最高的手牌置于牌组底。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/01/258999284/fed75202c9f5e3db571baa83ccd17632_6952420244278365959.png')
        .handle((_, { cmds }) => cmds.putCard({ cnt: 1, mode: CMD_MODE.HighHandCard, isOppo: true })),

    300009: () => card().name('肃净污染').since('v6.2.0').event().from(330012)
        .description('将我方所有手牌置于牌组底，然后抓相同数量+1张手牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/01/258999284/fed75202c9f5e3db571baa83ccd17632_6952420244278365959.png')
        .handle((_, event) => {
            const { cmds, hcardsCnt } = event;
            cmds.putCard({ mode: CMD_MODE.AllHandCards }).getCard(hcardsCnt + 1);
        }),

    301020: () => card().name('禁忌知识').event().costSame(0).tag(CARD_TAG.NonReconcile)
        .description('无法使用此牌进行元素调和，且每回合最多只能打出1张「禁忌知识」。；对我方出战角色造成1点[穿透伤害]，抓1张牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/fe20720734d5041d50cf6eab08689916_6711209992824489498.png')
        .handle((_, event) => {
            const { combatStatus, cmds } = event;
            cmds.attack(1, DAMAGE_TYPE.Pierce, { isOppo: false }).getCard(1);
            return { isValid: !combatStatus.has(301021), status: 301021 }
        }),

    301033: () => card().name('积木小人').since('v5.8.0').event().costSame(1).simulanka()
        .description('召唤【smn301028】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/80704cf14d47841ff54dfd658bdffba4_5364615516522900370.png')
        .handle(() => ({ summon: 301028 })),

    301034: () => card().name('折纸飞鼠').since('v5.8.0').event().costSame(1).simulanka()
        .description('召唤【smn301029】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/b1d95145d18301e8c5d22b8f314d95b3_4086315130176794183.png')
        .handle(() => ({ summon: 301029 })),

    301035: () => card().name('跳跳纸蛙').since('v5.8.0').event().costSame(1).simulanka()
        .description('召唤【smn301030】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/40278ec42e615000753d766e5e6ddf22_1265067356573715766.png')
        .handle(() => ({ summon: 301030 })),

    301036: () => card().name('折纸胖胖鼠').since('v5.8.0').event().costSame(1).simulanka()
        .description('召唤【smn301031】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/8f36cb575445a91e8db23f3d50c9e96c_5654752298718783353.png')
        .handle(() => ({ summon: 301031 })),

    301038: () => card().name('木质玩具剑').since('v6.2.0').event().costSame(1).canSelectHero(1).from(321033)
        .description('治疗目标角色2点，生成2个随机基础元素骰。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/01/258999284/ca277a16db058112ede7aa3526b651e8_8217966532984322204.png')
        .handle((_, { cmds }) => (cmds.heal(2).getDice(2, { mode: CMD_MODE.Random }), { notPreview: true })),

    301039: () => card().name('重铸圣剑').since('v6.2.0').event().costAny(4).canSelectHero(1).from(321033)
        .description('治疗目标角色12点，使其获得效果：【[重击]后：】造成5点该角色元素类型的伤害。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/01/258999284/06104e44e99e64730577181faff351db_4825720484924612570.png')
        .handle((_, { cmds }) => (cmds.heal(12), { status: 301040, notPreview: true })),

    301043: () => card().since('v7.2.0').name('藏品·遗迹重机').event().costSame(1).from(321042)
        .description('用[万能元素骰]将我方元素骰总数补充至2。我方【crd321042】每有6点冒险经历，补充数+1，最多补充至4。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/11/03/258999284/34a111b13f9c04857986a628e6f34c9d_8234153964572216796.png')
        .handle((_, event) => {
            const { supports, dices, cmds } = event;
            const spt = supports.get(321042);
            const diceCnt = Math.min(4, 2 + Math.floor((spt?.useCnt ?? 0) / 6)) - dices.length;
            if (diceCnt <= 0) return;
            cmds.getDice(diceCnt, { element: DICE_COST_TYPE.Omni });
        }),

    301044: () => card().since('v7.2.0').name('藏品·浮游草蕈兽').event().costDendro(1).from(321042)
        .description('在我方牌组中随机生成2张事件牌，然后抓2张牌。我方【crd321042】每有4点冒险经历，额外生成并抓1张，最多额外3张。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/11/03/258999284/34a111b13f9c04857986a628e6f34c9d_8234153964572216796.png')
        .handle((_, event) => {
            const { supports, cmds, getCardIds } = event;
            const spt = supports.get(321042);
            const cardCnt = 2 + Math.min(3, Math.floor((spt?.useCnt ?? 0) / 4));
            cmds.addCard(cardCnt, getCardIds(c => c.type == CARD_TYPE.Event), { isNotPublic: true })
                .getCard(cardCnt);
        }),

    301045: () => card().since('v7.2.0').name('藏品·膨膨兽').event().costHydro(1).from(321042)
        .description('治疗我方受伤最多的角色2点。我方【crd321042】每有4点冒险经历，额外治疗1点，最多额外治疗3点。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/11/03/258999284/34a111b13f9c04857986a628e6f34c9d_8234153964572216796.png')
        .handle((_, event) => {
            const { supports, heros, cmds } = event;
            if (!heros.hasHurt) return { isValid: false }
            const spt = supports.get(321042);
            const heal = 2 + Math.min(3, Math.floor((spt?.useCnt ?? 0) / 4));
            cmds.heal(heal, { hidxs: heros.getMaxHurtHidxs() });
        }),

    302202: () => card().name('太郎丸的存款').event().costSame(0).from(322024)
        .description('生成1个[万能元素骰]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/ec89e83a04c551ed3814157e8ee4a3e8_6552557422383245360.png')
        .handle((_, { cmds }) => cmds.getDice(1, { element: DICE_COST_TYPE.Omni }).res),

    302203: () => card().name('「清洁工作」').event().costSame(0).from(322025)
        .description('我方出战角色下次造成伤害+1。（可叠加，最多叠加到+2）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/382849ade5e2cebea6b3a77a92f49f5b_4826032308536650097.png')
        .handle(() => ({ status: 302204 })),

    302206: () => card().name('瑟琳的声援').event().costSame(0).from(322027)
        .description('随机将2张美露莘推荐的「料理」加入手牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/b8cc5a1a4f585ab31d7af7621fe7cc9a_7205746796255007122.png')
        .handle((_, { cmds }) => cmds.getCard(2, { subtype: CARD_SUBTYPE.Food }).res),

    302207: () => card().name('洛梅的声援').event().costSame(0).from(322027)
        .description('随机将2张美露莘好奇的「圣遗物」加入手牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/b8cc5a1a4f585ab31d7af7621fe7cc9a_7205746796255007122.png')
        .handle((_, { cmds }) => cmds.getCard(2, { subtype: CARD_SUBTYPE.Relic }).res),

    302208: () => card().name('柯莎的声援').event().costSame(0).from(322027)
        .description('随机将2张美露莘称赞的「武器」加入手牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/b8cc5a1a4f585ab31d7af7621fe7cc9a_7205746796255007122.png')
        .handle((_, { cmds }) => cmds.getCard(2, { subtype: CARD_SUBTYPE.Weapon }).res),

    302209: () => card().name('夏诺蒂拉的声援').event().costSame(1).from(322027)
        .description('随机将2张美露莘看好的超棒事件牌加入手牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/b8cc5a1a4f585ab31d7af7621fe7cc9a_7205746796255007122.png')
        .handle((_, event) => {
            event.cmds.getCard(2, {
                subtype: CARD_SUBTYPE.ElementResonance,
                cardTag: CARD_TAG.LocalResonance,
                exclude: [331101, 331201, 331331, 331401, 331501, 331601, 331701, 332015, 332016],
            });
        }),

    302210: () => card().name('希洛娜的声援').event().costSame(0).from(322027)
        .description('接下来3个回合结束时，各将1张美露莘看好的超棒事件牌加入手牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/b8cc5a1a4f585ab31d7af7621fe7cc9a_7205746796255007122.png')
        .handle(() => ({ status: 302219 })),

    302211: () => card().name('希露艾的声援').event().costSame(1).from(322027)
        .description('复制对方牌库顶部的3张牌，加入手牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/b8cc5a1a4f585ab31d7af7621fe7cc9a_7205746796255007122.png')
        .handle((_, event) => {
            const { epile, cmds } = event;
            cmds.getCard(3, { card: epile.slice(0, 3) });
        }),

    302212: () => card().name('薇尔妲的声援').event().costAny(2).from(322027)
        .description('随机将2张「秘传」卡牌加入你的手牌，并恢复双方牌手的「秘传」卡牌使用机会。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/b8cc5a1a4f585ab31d7af7621fe7cc9a_7205746796255007122.png')
        .handle((_, event) => {
            const { playerInfo, eplayerInfo, cmds } = event;
            cmds.getCard(2, { subtype: CARD_SUBTYPE.Legend });
            return {
                exec: () => {
                    playerInfo.isUsedLegend = false;
                    eplayerInfo.isUsedLegend = false;
                }
            }
        }),

    302213: () => card().name('芙佳的声援').event().costSame(0).from(322027)
        .description('随机生成「伙伴」到场上，直到填满双方支援区。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/b8cc5a1a4f585ab31d7af7621fe7cc9a_7205746796255007122.png')
        .handle((_, event) => ({
            exec: () => {
                const { supports, esupports, cmds, random } = event;
                const supportLen = MAX_SUPPORT_COUNT - supports.length;
                const esupportLen = MAX_SUPPORT_COUNT - esupports.length;
                const allyPool = [
                    322001, 322002, 322005, 322006, 322008, 322009, 322010,
                    322011, 322012, 322013, 322014, 322015, 322017, 322018,
                    322019, 322020, 322021, 322023, 322025, 322026,
                ];
                cmds.getSupport(random(allyPool, supportLen))
                    .getSupport(random(allyPool, esupportLen), { isOppo: true })
            }
        })),

    302214: () => card().name('托皮娅的声援').event().costSame(0).from(322027)
        .description('抓2张牌，双方获得以下效果：本回合打出手牌后，随机[舍弃]1张牌或抓1张牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/b8cc5a1a4f585ab31d7af7621fe7cc9a_7205746796255007122.png')
        .handle((_, { cmds }) => (cmds.getCard(2), { status: 302216, statusOppo: 302216 })),

    302215: () => card().name('卢蒂妮的声援').event().costSame(0).from(322027)
        .description('抓2张牌，双方获得以下效果：角色使用技能后，随机受到2点治疗或2点[穿透伤害]。[可用次数]：2')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/b8cc5a1a4f585ab31d7af7621fe7cc9a_7205746796255007122.png')
        .handle((_, { cmds }) => (cmds.getCard(2), { status: 302217, statusOppo: 302217 })),

    302220: () => card().name('医疗器材投资·大计划').ally().costSame(0).from(322033)
        .description('【行动阶段开始时：】此卡牌累计1点「进度」。「进度」达到1时，治疗我方受伤最多的角色2点，然后弃置此卡牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/f255373e88c78033d76084c036cf03b4_8225790107404417194.png'),

    302221: () => card().name('医疗器材投资·特大计划').ally().costSame(0).from(322033)
        .description('【行动阶段开始时：】此卡牌累计1点「进度」。「进度」达到2时，治疗我方受伤最多的角色4点，然后弃置此卡牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/f255373e88c78033d76084c036cf03b4_8225790107404417194.png'),

    302222: () => card().name('医疗器材投资·超级大计划').ally().costSame(0).from(322033)
        .description('【行动阶段开始时：】此卡牌累计1点「进度」。「进度」达到3时，治疗我方受伤最多的角色6点，然后弃置此卡牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/f255373e88c78033d76084c036cf03b4_8225790107404417194.png'),

    302223: () => card().name('图形对抗投资·大计划').ally().costSame(0).from(322033)
        .description('【行动阶段开始时：】此卡牌累计1点「进度」。「进度」达到1时，抓2张牌，然后弃置此卡牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/f255373e88c78033d76084c036cf03b4_8225790107404417194.png'),

    302224: () => card().name('图形对抗投资·特大计划').ally().costSame(0).from(322033)
        .description('【行动阶段开始时：】此卡牌累计1点「进度」。「进度」达到2时，抓4张牌，然后弃置此卡牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/f255373e88c78033d76084c036cf03b4_8225790107404417194.png'),

    302225: () => card().name('图形对抗投资·超级大计划').ally().costSame(0).from(322033)
        .description('【行动阶段开始时：】此卡牌累计1点「进度」。「进度」达到3时，抓6张牌，然后弃置此卡牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/f255373e88c78033d76084c036cf03b4_8225790107404417194.png'),

    302226: () => card().name('能量机关投资·大计划').ally().costSame(0).from(322033)
        .description('【行动阶段开始时：】此卡牌累计1点「进度」。「进度」达到1时，获得1个随机基础元素骰，然后弃置此卡牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/f255373e88c78033d76084c036cf03b4_8225790107404417194.png'),

    302227: () => card().name('能量机关投资·特大计划').ally().costSame(0).from(322033)
        .description('【行动阶段开始时：】此卡牌累计1点「进度」。「进度」达到2时，获得2个随机基础元素骰，然后弃置此卡牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/f255373e88c78033d76084c036cf03b4_8225790107404417194.png'),

    302228: () => card().name('能量机关投资·超级大计划').ally().costSame(0).from(322033)
        .description('【行动阶段开始时：】此卡牌累计1点「进度」。「进度」达到3时，获得3个随机基础元素骰，然后弃置此卡牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/f255373e88c78033d76084c036cf03b4_8225790107404417194.png'),

    302229: () => card().name('乐平波琳的医疗器材投资').ally().costSame(0).from(322033)
        .description('对我方出战角色造成1点[穿透伤害]，执行1个「治疗」效果相关的计划。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/f255373e88c78033d76084c036cf03b4_8225790107404417194.png')
        .handle((_, event) => {
            const { cmds, supports, random } = event;
            const [sptId] = random([302220, 302221, 302222]);
            cmds.clear().attack(1, DAMAGE_TYPE.Pierce, { isOppo: false })
                .convertSupport(supports.get(322033)!.entityId, sptId);
        }),

    302230: () => card().name('乐平波琳的图形对抗投资').ally().costSame(0).from(322033)
        .description('[舍弃]1张随机手牌，执行1个「抓牌」效果相关的计划。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/f255373e88c78033d76084c036cf03b4_8225790107404417194.png')
        .handle((_, event) => {
            const { hcardsCnt, cmds, supports, random } = event;
            if (hcardsCnt == 0) return cmds.clear().convertSupport(supports.get(322033)!.entityId, -1);
            const [sptId] = random([302223, 302224, 302225]);
            cmds.clear().discard({ mode: CMD_MODE.Random })
                .convertSupport(supports.get(322033)!.entityId, sptId);
        }),

    302231: () => card().name('乐平波琳的能量机关投资').ally().costSame(0).from(322033)
        .description('移除我方1个元素骰，执行1个「元素骰」效果相关的计划。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/f255373e88c78033d76084c036cf03b4_8225790107404417194.png')
        .handle((_, event) => ({
            exec: () => {
                const { dicesCnt, cmds, supports, dices, random } = event;
                if (dicesCnt == 0) return cmds.clear().convertSupport(supports.get(322033)!.entityId, -1);
                const [sptId] = random([302226, 302227, 302228]);
                const diceIdx = random(dices.length - 1);
                cmds.clear().consumeDice(dices.map((_, i) => i == diceIdx))
                    .convertSupport(supports.get(322033)!.entityId, sptId);
            }
        })),

    303041: () => card().name('超导祝佑·极寒').support().costCryo(1).from(331004)
        .description('【投掷阶段：】总是投出2个[冰元素骰]和2个[雷元素骰]。；【敌方受到[物理伤害]或[冰元素伤害]后：】赋予敌方随机1张手牌【sts207】和【sts201】。（每回合2次）')
        .description('【投掷阶段：】总是投出2个[冰元素骰]和2个[雷元素骰]。；【我方造成[物理伤害]或[冰元素伤害]后：】赋予敌方随机1张手牌【sts207】和【sts201】。（每回合2次）', 'v6.6.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/220844acacd702c8f92aad82e7d96623_5315388284063760184.png'),

    303042: () => card().name('超导祝佑·电冲').support().costElectro(1).costElectro(3, 'v6.7.0').from(331004)
        .description('【投掷阶段：】总是投出2个[冰元素骰]和2个[雷元素骰]。；【我方触发‹1›‹4›超导反应后：】敌方生命值最高的一名角色受到1点[穿透伤害]。（每回合3次）')
        .description('【投掷阶段：】总是投出2个[冰元素骰]和2个[雷元素骰]。；【我方触发‹1›‹4›超导反应后：】敌方生命值最高的一名角色受到2点[穿透伤害]。（每回合3次）', 'v6.7.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/e8287dd024da7371e0b63e46a30d2a6c_2412669000349703896.png'),

    303051: () => card().name('蒸发祝佑·狂浪').support().costHydro(2).from(331005)
        .description('【投掷阶段：】总是投出2个[水元素骰]和2个[火元素骰]。；【我方触发‹2›‹3›蒸发反应后：】治疗我方生命值最低的角色1点，并使其下次造成的伤害+1。（每回合2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/557df6a457de8fdcedf8af83c6576677_4257023489640671842.png'),

    303052: () => card().name('蒸发祝佑·炽燃').support().costPyro(2).from(331005)
        .description('【投掷阶段：】总是投出2个[水元素骰]和2个[火元素骰]。；【我方火元素角色使用「元素战技」时：】少花费1个元素骰。（每回合2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/6cefde16b12d20492f13b63a28bf9cac_6861741050253678167.png'),

    303061: () => card().name('绽放祝佑·甘露').support().costHydro(2).from(331006)
        .description('【投掷阶段：】总是投出2个[水元素骰]和2个[草元素骰]。；【每回合第2次打出卡牌后：】我方受伤最多的角色获得2点额外最大生命值。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/4fa666c69857c144c9f790ba8208e228_3189621672988665237.png'),

    303062: () => card().name('绽放祝佑·蔓生').support().costDendro(2).from(331006)
        .description('【投掷阶段：】总是投出2个[水元素骰]和2个[草元素骰]。；【我方触发元素反应后：】造成1点[水元素伤害]。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/dc80cc3afbe6174ad546f2acd3ebe188_6001594869439196326.png'),

    303071: () => card().name('火岩祝佑·回火').support().costPyro(2).from(331007)
        .description('【投掷阶段：】总是投出2个[火元素骰]和2个[岩元素骰]。；我方场上存在[护盾]角色状态或[护盾]出战状态时，造成的[火元素伤害]和[岩元素伤害]+1。（每回合3次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/f85c37d1496ce4df0a802bd4232e6142_5557095500474527073.png'),

    303072: () => card().name('火岩祝佑·重熔').support().costGeo(3).from(331007)
        .description('【投掷阶段：】总是投出2个[火元素骰]和2个[岩元素骰]。；【敌方受到[火元素伤害]或[岩元素伤害]后：】我方生成2层【sts203】。（每回合1次）')
        .description('【投掷阶段：】总是投出2个[火元素骰]和2个[岩元素骰]。；【我方造成[火元素伤害]或[岩元素伤害]后：】生成2层【sts203】。（每回合1次）', 'v6.7.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/08/80663279/b979576ce63b9a960d8700769d1c6906_906928291198687109.png'),

    303081: () => card().name('冰草祝佑·棘霜').support().costSame(0).from(331008)
        .description('【投掷阶段：】总是投出2个[冰元素骰]和2个[草元素骰]。；【结束阶段：】对敌方附着有‹1冰元素›或‹7草元素›的角色造成2点[穿透伤害]，然后移除其‹1冰元素›和‹7草元素›附着。')
        .description('【投掷阶段：】总是投出2个[冰元素骰]和2个[草元素骰]。；【结束阶段：】对敌方附着有‹1冰元素›的角色造成2点[穿透伤害]，然后移除其‹1冰元素›附着。', 'v7.2.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/05/18/258999284/ec7596201c2afdd0f247ca27affe74a3_9203418862356885387.png'),

    303082: () => card().name('冰草祝佑·寒蔓').support().costDendro(1).from(331008)
        .description('【投掷阶段：】总是投出2个[冰元素骰]和2个[草元素骰]。；【我方使用技能后，如果敌方出战角色附着‹1冰元素›和‹7草元素›：】移除敌方出战角色‹7草元素›附着，造成2点[草元素伤害]，抓1张牌，治疗我方受伤最多的角色1点。（每回合2次）')
        .description('【投掷阶段：】总是投出2个[冰元素骰]和2个[草元素骰]。；【我方使用技能后，如果敌方出战角色附着‹7草元素›：】抓1张牌，治疗我方受伤最多的角色1点，然后移除敌方出战角色‹7草元素›附着。（每回合2次）', 'v7.2.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/05/18/258999284/cb88da3a6c17e45c451addea61bedf00_1013946575322152366.png'),

    303091: () => card().name('雷风祝佑·疾霆').support().costElectro(1).from(331009)
        .description('【投掷阶段：】总是投出2个[雷元素骰]和2个[风元素骰]。；【结束阶段：】敌方每有一个角色附着‹4雷元素›，我方一名角色获得1点[充能]（出战角色优先）。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/05/16/258999284/6a3bb416801c6aaa5d3ca5bd5c7b9ea1_8774806522209675227.png'),

    303092: () => card().name('雷风祝佑·罡风').support().costAnemo(2).from(331009)
        .description('【投掷阶段：】总是投出2个[雷元素骰]和2个[风元素骰]。；【我方触发扩散反应后：】优先对敌方出战角色造成2点[风元素伤害]。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/05/16/258999284/9f6023aaee177a02cee9e13facf33172_7440847213145962427.png'),

    303101: () => card().name('水风祝佑·水爆').support().costHydro(2).from(331010)
        .description('【投掷阶段：】总是投出2个[水元素骰]和2个[风元素骰]。；【我方获得治疗时：】对敌方出战角色造成2点[风元素伤害]。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/06/29/258999284/0f3fe652a35eee4759ffdef0e76e069c_2634408519148599471.png'),

    303102: () => card().name('水风祝佑·漩风').support().costAnemo(2).from(331010)
        .description('【投掷阶段：】总是投出2个[水元素骰]和2个[风元素骰]。；【我方触发扩散反应时：】对敌方出战角色的伤害+1，治疗我方受伤最多的角色1点。（每回合2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/06/29/258999284/fdf8efe7908e845fa7636b6cb00b9b9d_7307940214502987526.png'),

    303111: () => card().name('雷草祝佑·碎霆').support().costElectro(1).from(331011)
        .description('【投掷阶段：】总是投出2个[雷元素骰]和2个[草元素骰]。；【我方存在激化领域时：】我方释放「元素爆发」少花费2个元素骰。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/06/29/258999284/30d75130620c530dda586addb2bfddb3_5182791141214786646.png'),

    303112: () => card().name('雷草祝佑·锐核').support().costDendro(2).from(331011)
        .description('【投掷阶段：】总是投出2个[雷元素骰]和2个[草元素骰]。；【我方存在激化领域时：】我方释放「元素战技」少花费1个元素骰。（每回合2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/06/29/258999284/81a8a0cb8d3f41f59a722d85d77c375c_1473849979278768367.png'),

    303121: () => card().name('超载祝佑·追燃').support().costPyro(1).from(331012)
        .description('【投掷阶段：】总是投出2个[雷元素骰]和2个[火元素骰]。；【敌方累计切换角色3次后：】下次我方行动前，我方抓1张牌，然后自动免费打出费用最高的1张手牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/09/22/258999284/92f3dd69833b003c9ab22dd1283a24da_5268394314124498645.png'),

    303122: () => card().name('超载祝佑·霆击').support().costElectro(2).from(331012)
        .description('【投掷阶段：】总是投出2个[雷元素骰]和2个[火元素骰]。；【敌方每切换一次角色后：】对敌方出战角色造成1点[穿透伤害]，然后本回合此牌造成的[穿透伤害]+1（最多2）。')
        .description('【投掷阶段：】总是投出2个[雷元素骰]和2个[火元素骰]。；【敌方每切换一次角色后：】对敌方出战角色造成1点[穿透伤害]，然后本回合此牌造成的[穿透伤害]+1（最多3）。', 'v7.2.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/09/22/258999284/93291c4bf7feca99a9fa704d510a0e6f_24521591456454082.png'),

    303131: () => card().name('燃烧祝佑·极限火势').support().costPyro(1).from(331013)
        .description('【投掷阶段：】总是投出2个[火元素骰]和2个[草元素骰]。；【我方触发燃烧反应后：】我方【smn115】的[可用次数]+1。；【我方打出[当前元素骰费用]为0的卡牌后：】立刻触发我方【smn115】的「结束阶段」效果。（每回合2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/11/03/258999284/2126cefa1d4486a7aefcf4739aa86fba_7898781592280721031.png'),

    303132: () => card().name('燃烧祝佑·极限协奏').support().costDendro(1).from(331013)
        .description('【投掷阶段：】总是投出2个[火元素骰]和2个[草元素骰]。；【我方打出[当前元素骰费用]不低于2的牌后：】此牌累积1点计数（最多累计3点）。；此牌每有1点计数，我方【smn115】造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/11/03/258999284/39bdb59cce01561c42aeb8f027a3e64d_6029212977616190711.png'),

    303141: () => card().name('冻结祝佑·寒水').support().costHydro(1).from(331014)
        .description('【投掷阶段：】总是投出2个[水元素骰]和2个[冰元素骰]。；【我方触发‹2›‹1›冻结反应后：】赋予敌方[当前元素骰费用]最低的2张手牌【sts201】和【sts207】。；【结束阶段：】对敌方出战角色附着‹1冰元素›。如果敌方本回合内打出的行动牌小于2张，则治疗我方受伤最多的角色2点。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/12/15/258999284/ac796827e74d57cca7977d7957ab868c_1393167303220010504.png'),

    303142: () => card().name('冻结祝佑·冰裂').support().costCryo(1).from(331014)
        .description('【投掷阶段：】总是投出2个[水元素骰]和2个[冰元素骰]。；我方造成的[物理伤害]+1。；【结束阶段：】对敌方被冻结的角色造成0点[物理伤害]。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/12/15/258999284/b62419acf9658c1bbe919e4c4cbd78c4_7172618542473359861.png'),

    303151: () => card().name('融化祝佑·极限连域').support().costPyro(2).from(331015)
        .description('【投掷阶段：】总是投出2个[火元素骰]和2个[冰元素骰]。；【我方造成伤害时：】如果造成的伤害不低于4，则抓1张牌。')
        .src('#'),

    303152: () => card().name('融化祝佑·极限骤温').support().costCryo(1).from(331015)
        .description('【投掷阶段：】总是投出2个[火元素骰]和2个[冰元素骰]。；我方角色「普通攻击」造成的伤害+1。；【我方角色使用「普通攻击」时：】少花费1个[无色元素骰]。（每回合2次）')
        .src('#'),

    303230: () => card().name('海底宝藏').event().costSame(0).from(322027)
        .description('治疗我方出战角色1点，生成1个随机基础元素骰。（每个角色每回合最多受到1次来自本效果的治疗。）')
        .description('治疗我方出战角色1点，生成1个随机基础元素骰。', 'v4.8.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/3aff8ec3cf191b9696331d29ccb9d81e_7906651546886585440.png')
        .handle((_, event, ver) => {
            const { hero, cmds } = event;
            if (ver.lt('v4.8.0') || !hero.heroStatus.has(303231)) cmds.heal(1);
            cmds.getDice(1, { mode: CMD_MODE.Random });
            return { status: isCdt(ver.gte('v4.8.0'), 303231) }
        }),

    321032: () => card().name('沉玉谷').since('v6.1.0').adventure().costSame(0)
        .description('【冒险经历达到2时：】生成2张手牌【crd333029】。；【冒险经历达到4时：】我方获得3层【sts169】和【sts170】。；【冒险经历达到8时：】我方全体角色[附着水元素]，治疗我方受伤最多的角色10点，并使其获得2点最大生命值，然后弃置此牌。')
        .description('【冒险经历达到2时：】生成2张手牌【crd333029】。；【冒险经历达到4时：】我方获得3层【sts169】和【sts170】。；【冒险经历达到8时：】我方全体角色[附着水元素]，治疗我方受伤最多的角色至最大生命值，并使其获得2点最大生命值，然后弃置此牌。', 'v6.6.0')
        .description('【冒险经历达到2时：】生成2张手牌【crd333029】。；【冒险经历达到4时：】我方获得3层【sts169】和【sts170】。；【冒险经历达到7时：】我方全体角色[附着水元素]，治疗我方受伤最多的角色至最大生命值，并使其获得2点最大生命值，然后弃置此牌。', 'v6.3.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/10/21/258999284/679857616a563d304118fcd478c4cc2a_8197286737146985507.png'),

    321033: () => card().name('自体自身之塔').since('v6.2.0').adventure().costSame(0)
        .description('【入场时：】对我方所有角色造成1点[穿透伤害]。；【冒险经历达到偶数次时：】生成1个随机基础元素骰。；【冒险经历达到5时：】生成手牌【crd301038】。；【冒险经历达到12时：】生成手牌【crd301039】，然后弃置此牌。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/01/258999284/37df64f2ae5e690623f72429c7b04cb9_4494110869556525340.png'),

    321034: () => card().name('天蛇船').since('v6.3.0').adventure().costSame(0)
        .description('【冒险经历增加时：】将1个元素骰转换为[万能元素骰]。；【冒险经历达到2时：】抓1张牌。；【冒险经历达到4时：】我方出战角色附属2层【sts172】。；【冒险经历达到6时：】弃置敌方场上1个随机召唤物，召唤【smn301041】，然后弃置此牌。', 'v6.5.0', 'vlatest')
        .description('【冒险经历增加时：】将1个元素骰转换为[万能元素骰]。；【冒险经历达到2时：】抓2张牌。；【冒险经历达到4时：】我方出战角色附属2层【sts172】。；【冒险经历达到6时：】弃置敌方场上1个随机召唤物，召唤【smn301041】，然后弃置此牌。', 'v7.0.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/01/12/258999284/fe103e0d884968a8748b0fc93fba9ed4_2144437725451546476.png'),

    332033: () => magicCount(2).from(332032).src('https://patchwiki.biligame.com/images/ys/c/ca/dk2k14jsq9qj0grtette44bpdqh4dpp.png'),

    332034: () => magicCount(1).from(332032).src('https://patchwiki.biligame.com/images/ys/1/1b/c5zti536mrsj0na50s3t8kibv5wg221.png'),

    332035: () => magicCount(0).from(332032).src('https://patchwiki.biligame.com/images/ys/f/f7/6ftm4c5f3ybido92g8785bid5ia5yx1.png'),

    333021: () => card().name('奇瑰之汤·疗愈').food().costSame(0).canSelectHero(1).from(333020)
        .description('治疗目标角色2点。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/3ebfcee5c42c2a66d25b18c2241d6fba_5980484403709677390.png')
        .handle((_, { cmds }) => cmds.heal(2).res),

    333022: () => card().name('奇瑰之汤·助佑').food().costSame(0).canSelectHero(1).from(333020)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/3ebfcee5c42c2a66d25b18c2241d6fba_5980484403709677390.png')
        .description('本回合中，目标角色下次使用技能时少花费2个元素骰。')
        .handle(() => ({ status: 303317 })),

    333023: () => card().name('奇瑰之汤·激愤').food().costSame(0).canSelectHero(1).from(333020)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/3ebfcee5c42c2a66d25b18c2241d6fba_5980484403709677390.png')
        .description('本回合中，目标角色下次造成的伤害+1。（最多生效2次）')
        .description('本回合中，目标角色下一次造成的伤害+2。', 'v6.5.0')
        .handle(() => ({ status: 303318 })),

    333024: () => card().name('奇瑰之汤·宁静').food().costSame(0).canSelectHero(1).from(333020)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/3ebfcee5c42c2a66d25b18c2241d6fba_5980484403709677390.png')
        .description('本回合中，目标角色下次受到的伤害-2。')
        .handle(() => ({ status: 303319 })),

    333025: () => card().name('奇瑰之汤·安神').food().costSame(0).canSelectHero(1).from(333020)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/3ebfcee5c42c2a66d25b18c2241d6fba_5980484403709677390.png')
        .description('本回合中，目标我方角色受到的伤害-1。（最多生效3次）')
        .handle(() => ({ status: 303320 })),

    333026: () => card().name('奇瑰之汤·鼓舞').food().costSame(0).canSelectHero(1).from(333020)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/3ebfcee5c42c2a66d25b18c2241d6fba_5980484403709677390.png')
        .description('目标角色获得1点额外最大生命值。')
        .handle((_, { cmds }) => cmds.addMaxHp(1).res),

}

export const cardsTotal = (version: Version = VERSION[0], options: { force?: boolean, ignoreVersion?: boolean, ignoreInPool?: boolean } = {}) => {
    const { force, ignoreVersion, ignoreInPool } = options;
    if (version == 'vlatest') version = VERSION[0];
    const cards: Card[] = [];
    for (const id in allCards) {
        const cardBuilder = allCards[id]().version(version);
        if (((cardBuilder.notExist && !ignoreVersion) || (cardBuilder.notInCardPool && !ignoreInPool)) && !force) continue;
        cards.push(cardBuilder.id(+id).done());
    }
    return cards;
}

export const newCard = (version?: Version, options: { diff?: Record<number, Version>, dict?: Record<number, number> } = {}) => {
    return (id: number) => {
        try {
            const { diff = {}, dict = {} } = options;
            const dversion = diff[getDerivantParentId(id, dict)] ?? diff[getHidById(id)] ?? diff[id] ?? version;
            return allCards[id]?.().id(id).version(dversion).done() ?? NULL_CARD();
        } catch (e) {
            throw new Error(`not found card id: ${id}, ${e}`);
        }
    }
}

export const parseCard = (
    shareId: number, version?: Version,
    options: { diff?: Record<number, Version>, dict?: Record<number, number>, banList?: number[] } = {}
) => {
    const { diff = {}, dict = {}, banList = [] } = options;
    const card = cardsTotal(version).find(c => c.shareId == shareId) ?? NULL_CARD();
    if (banList.includes(card.id)) return NULL_CARD();
    const dversion = diff[getDerivantParentId(card.id, dict)] ?? diff[getHidById(card.id)] ?? diff[card.id] ?? version;
    if (dversion == version) return card;
    return cardsTotal(dversion).find(c => c.shareId == shareId) ?? NULL_CARD();
};
