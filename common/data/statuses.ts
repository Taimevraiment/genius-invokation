import { Status, Trigger } from "../../typing";
import {
    CARD_SUBTYPE, CARD_TAG, CARD_TYPE, CMD_MODE, COST_TYPE, DAMAGE_TYPE, DICE_COST_TYPE, ELEMENT_CODE, ELEMENT_CODE_KEY, ELEMENT_TYPE,
    ELEMENT_TYPE_KEY, ElementType, HERO_TAG, PHASE, PureElementType,
    SKILL_TYPE, SkillType, STATUS_TYPE, VERSION,
    Version, WEAPON_TYPE, WeaponType
} from "../constant/enum.js";
import { MAX_HANDCARDS_COUNT, MAX_STATUS_COUNT, MAX_SUMMON_COUNT, MAX_USE_COUNT } from "../constant/gameOption.js";
import { NULL_STATUS } from "../constant/init.js";
import { DEBUFF_BG_COLOR, ELEMENT_ICON, ELEMENT_NAME, SKILL_TYPE_NAME, STATUS_BG_COLOR, STATUS_ICON } from "../constant/UIconst.js";
import { getDerivantParentId, getHidById, getObjById, getVehicleIdByCid } from "../utils/gameUtil.js";
import { isCdt } from "../utils/utils.js";
import { status, StatusBuilderHandleEvent, StatusBuilderHandleRes, StatusHandleRes } from "./builder/statusBuilder.js";

const enchantStatus = (el: PureElementType, addDmg: number = 0) => {
    const elName = ELEMENT_NAME[el];
    const hasAddDmgDesc = addDmg > 0 ? `，且造成的[${elName}伤害]+${addDmg}` : '';
    return status(`${elName}附魔`).heroStatus().type(STATUS_TYPE.Enchant)
        .icon(addDmg > 0 ? STATUS_ICON.ElementAtkUp : STATUS_ICON.Enchant)
        .description(`所附属角色造成的[物理伤害]变为[${elName}伤害]${hasAddDmgDesc}。；[roundCnt]`)
        .handle(() => ({ attachEl: el, addDmg }));
}

// statusId若为-1则显示角标, >0为护盾状态Id, <0为关联特技牌id
const readySkillStatus = (name: string, skill: number, statusId: number = 0, exec?: (event: StatusBuilderHandleEvent) => void) => {
    return status(name).heroStatus().icon(STATUS_ICON.Special).useCnt(1)
        .type(STATUS_TYPE.ReadySkill).type(statusId >= 0, STATUS_TYPE.Sign)
        .description(`本角色将在下次行动时，直接使用技能：【${skill < 5 ? SKILL_TYPE_NAME[skill as SkillType] : `rsk${skill}`}】。`)
        .handle((status, event) => {
            const { hero, trigger, source } = event;
            if (trigger == 'slot-destroy' && source == -statusId) {
                return { triggers: trigger, exec: () => status.dispose() }
            }
            return {
                triggers: ['switch-from', 'useReadySkill'],
                skill: isCdt(trigger == 'useReadySkill', skill),
                exec: () => {
                    status.minusUseCnt();
                    exec?.(event);
                    hero.heroStatus.get(statusId)?.dispose();
                }
            }
        });
}

const senlin1Status = (name: string) => {
    return status(name + '（生效中）').heroStatus().icon(STATUS_ICON.Buff).roundCnt(1)
        .type(STATUS_TYPE.Round, STATUS_TYPE.Usage, STATUS_TYPE.Sign)
        .description('【角色在本回合中，下次对角色打出「天赋」或使用「元素战技」时：】少花费2个元素骰。')
        .handle((status, event) => {
            if (status.roundCnt <= 0) return;
            const { isMinusDiceTalent, isMinusDiceSkill } = event;
            const triggers: Trigger[] = [];
            if (isMinusDiceTalent) triggers.push('card');
            if (isMinusDiceSkill) triggers.push('skilltype2');
            return {
                minusDiceSkill: { skilltype2: [0, 0, 2] },
                minusDiceCard: isCdt(isMinusDiceTalent, 2),
                triggers,
                exec: () => status.dispose(),
            }
        });
}

const senlin2Status = (name: string) => {
    return status(name + '（生效中）').heroStatus().icon(STATUS_ICON.Buff).roundCnt(1)
        .type(STATUS_TYPE.Round, STATUS_TYPE.Usage, STATUS_TYPE.Sign)
        .description('【角色在本回合中，下次使用「普通攻击」后：】生成2个此角色类型的元素骰。')
        .handle((status, { cmds }) => ({
            triggers: 'skilltype1',
            exec: () => {
                status.dispose();
                cmds.getDice(2, { mode: CMD_MODE.FrontHero });
            }
        }));
}

const card311306sts = (name: string) => {
    return status(name).heroStatus().icon(STATUS_ICON.AtkUp).roundCnt(1).useCnt(1).maxCnt(2)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage).type(ver => !ver.isOffline, STATUS_TYPE.Sign).from(311306)
        .description('本回合内，所附属角色下次造成的伤害额外+1。')
        .handle(status => ({ triggers: 'skill-dmg', addDmg: status.useCnt, exec: () => status.dispose() }));
}

const card332016sts = (element: ElementType) => {
    const names = ['', '冰萤术士', '藏镜仕女', '火铳游击兵', '雷锤前锋军'];
    return status('愚人众伏兵·' + names[ELEMENT_CODE[element]]).combatStatus().useCnt(2).perCnt(1)
        .type(STATUS_TYPE.Attack).icon(ELEMENT_ICON[element] + '-dice').iconBg(DEBUFF_BG_COLOR).from(332016)
        .description(`所在阵营的角色使用技能后：对所在阵营的出战角色造成1点[${ELEMENT_NAME[element]}伤害]。（每回合1次）；[useCnt]`)
        .handle(status => ({
            triggers: isCdt(status.perCnt > 0, 'after-skill'),
            damage: 1,
            element,
            isSelf: true,
            exec: () => {
                status.minusUseCnt();
                status.minusPerCnt();
            }
        }));
}

const card332024sts = (minusCnt: number) => {
    return status('琴音之诗（生效中）').combatStatus().roundCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).icon(STATUS_ICON.Buff).from(332024)
        .description(`【本回合中，我方下一次打出「圣遗物」手牌时：】少花费${minusCnt}个元素骰。`)
        .handle((status, event) => {
            if (!event.isMinusDiceRelic) return;
            return {
                triggers: 'card',
                minusDiceCard: minusCnt,
                exec: () => status.dispose(),
            }
        });
}

const hero1505sts = (swirlEl: PureElementType) => {
    return status(`风物之诗咏·${ELEMENT_NAME[swirlEl][0]}`).combatStatus().icon('#').useCnt(2)
        .type(STATUS_TYPE.AddDamage).iconBg(STATUS_BG_COLOR[swirlEl])
        .description(`我方角色和召唤物所造成的[${ELEMENT_NAME[swirlEl]}伤害]+1。；[useCnt]`)
        .handle((status, event) => {
            const { skill, isSummon } = event;
            if (!skill?.isHeroSkill && isSummon == -1) return;
            return {
                triggers: `${ELEMENT_TYPE_KEY[swirlEl]}-dmg`,
                addDmgCdt: 1,
                exec: () => status.minusUseCnt(),
            }
        });
}

const hero1513sts = (swirlEl: PureElementType) => {
    return status(`聚风真眼·${ELEMENT_NAME[swirlEl][0]}`).heroStatus().useCnt(1)
        .type(STATUS_TYPE.Attack).icon('#')
        .description(`【所在阵营选择行动前：】对所附属角色造成1点[${ELEMENT_NAME[swirlEl]}伤害]。；[useCnt]`)
        .handle(status => ({
            damage: 1,
            element: swirlEl,
            isSelf: true,
            triggers: 'action-start',
            exec: () => status.minusUseCnt(),
        }));
}

const hero1515sts = (swirlEl: PureElementType) => {
    return status(`镇静标记·${ELEMENT_NAME[swirlEl][0]}`).heroStatus().useCnt(1)
        .type(STATUS_TYPE.Attack).icon('#')
        .description(`【所在阵营选择行动前：】对所附属角色造成2点[${ELEMENT_NAME[swirlEl]}伤害]。；[useCnt]`)
        .handle(status => ({
            damage: 2,
            element: swirlEl,
            isSelf: true,
            triggers: 'action-start',
            exec: () => status.minusUseCnt(),
        }));
}

const hero1611sts = (el: ElementType) => {
    const stsId = [, 216116, 216114, 216115, 216117, , 216113][ELEMENT_CODE[el]];
    return status(`「源音采样」·${ELEMENT_NAME[el][0]}`).heroStatus().icon('#').maxCnt(3)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.NonDestroy, STATUS_TYPE.Show)
        .description(`【回合开始时：】如果所附属角色拥有2点「夜魂值」，则在敌方场上生成【sts${stsId}】。激活全部「源音采样」后，消耗2点「夜魂值」。`)
        .handle((status, event) => {
            const { heros, hidx = -1, cmds } = event;
            const heroStatus = heros[hidx]?.heroStatus;
            if ((getObjById(heroStatus, 116111)?.useCnt ?? 0) < 2) return;
            cmds.getStatus(stsId, { isOppo: true });
            const sts = [...heroStatus].reverse().find(s => [116113, 116114, 116115, 116116, 116117].includes(s.id));
            if (status.id == sts?.id) cmds.consumeNightSoul(hidx, 2);
            return { triggers: 'phase-start', isAddTask: true }
        });
}

const hero1611sts2 = (el: ElementType) => {
    return status(`受到的${ELEMENT_NAME[el]}伤害增加`).combatStatus().type(STATUS_TYPE.AddDamage)
        .icon(`${ELEMENT_ICON[el]}-dice`).iconBg(DEBUFF_BG_COLOR).roundCnt(1)
        .description(`我方受到的[${ELEMENT_NAME[el]}伤害]增加1点。；[roundCnt]`)
        .handle(() => ({ triggers: `${ELEMENT_TYPE_KEY[el]}-getdmg`, getDmg: 1 }));
}

const shieldCombatStatus = (name: string, cnt = 2, mcnt = 0) => {
    return status(name).combatStatus().type(STATUS_TYPE.Shield).useCnt(cnt).maxCnt(mcnt)
        .description(`为我方出战角色提供${cnt}点[护盾]。${mcnt > 0 ? `（可叠加${mcnt < MAX_USE_COUNT ? `，最多到${mcnt}` : '没有上限'}）` : ''}`);
}

const shieldHeroStatus = (name: string, cnt = 2, maxCnt = 0) => {
    return status(name).heroStatus().useCnt(cnt).maxCnt(maxCnt).type(STATUS_TYPE.Shield)
        .description(`提供${cnt}点[护盾]，保护所附属角色。${maxCnt > 0 ? `（可叠加${maxCnt < MAX_USE_COUNT ? `，最多到${maxCnt}` : '没有上限'}）` : ''}`)
}

const readySkillShieldStatus = (name: string) => {
    return status(name).heroStatus().type(STATUS_TYPE.Shield).useCnt(2)
        .description(`准备技能期间，提供2点[护盾]，保护所附属角色。`);
}

const coolDownStatus = (name: string, cardId: number) => {
    return status(`${name}（冷却中）`).combatStatus().icon(STATUS_ICON.Debuff).roundCnt(1)
        .type(STATUS_TYPE.Round, STATUS_TYPE.Sign).from(cardId)
        .description(`本回合无法再打出【crd${cardId}】。`);
}

const continuousActionHandle = (status: Status, event: StatusBuilderHandleEvent): StatusBuilderHandleRes | void => {
    const { trigger } = event;
    if (trigger != 'kill' && status.useCnt == -1) return;
    return {
        triggers: ['change-turn', 'kill'],
        isQuickAction: trigger == 'change-turn',
        exec: () => {
            if (trigger == 'kill') status.setUseCnt(1);
            else if (trigger == 'change-turn') status.dispose();
        }
    }
}

const nightSoul = (options: { isAccumate?: boolean, roundCnt?: number } = {}) => {
    const { isAccumate = true, roundCnt = -1 } = options;
    return () => status('夜魂加持').heroStatus().useCnt(0).maxCnt(2).addCnt(0).roundCnt(roundCnt)
        .type(STATUS_TYPE.Accumulate, STATUS_TYPE.Usage, STATUS_TYPE.NightSoul)
        .description(`所附属角色可累积「夜魂值」。（最多累积到2点）${isAccumate ? '' : '；「夜魂值」为0时，退出【夜魂加持】。'}${roundCnt > -1 ? `；[roundCnt]` : ''}`)
        .handle(status => {
            if (status.useCnt > 0 || isAccumate) return;
            return { triggers: ['action-start', 'action-start-oppo'], exec: () => status.dispose() }
        });
}

const elementAtkUp = (el: PureElementType) => {
    return status(`${ELEMENT_NAME[el]}伤害增加`).combatStatus().type(STATUS_TYPE.AddDamage)
        .icon(STATUS_ICON.ElementAtkUp).useCnt(1).maxCnt(MAX_USE_COUNT)
        .description(`我方下一次造成的[${ELEMENT_NAME[el]}伤害]增加。${el != ELEMENT_TYPE.Anemo ? '（扩散伤害除外）' : ''}（可叠加，无上限）`)
        .handle(status => ({
            triggers: `${ELEMENT_TYPE_KEY[el]}-dmg`,
            addDmgCdt: status.useCnt,
            exec: () => status.dispose(),
        }));
}

const allStatuses: Record<number, (...args: any) => ReturnType<typeof status>> = {

    106: () => status('冻结').heroStatus().roundCnt(1).icon('#')
        .type(STATUS_TYPE.Round, STATUS_TYPE.AddDamage, STATUS_TYPE.Sign, STATUS_TYPE.NonAction)
        .description('角色无法使用技能持续到回合结束。；角色受到[火元素伤害]或[物理伤害]时，移除此效果，使该伤害+2')
        .handle(status => ({
            getDmg: 2,
            triggers: ['Physical-getdmg', 'Pyro-getdmg'],
            exec: () => status.dispose(),
        })),

    111: () => shieldCombatStatus('结晶', 1, 2),

    116: () => status('草原核').combatStatus().type(STATUS_TYPE.AddDamage).icon('#').useCnt(1)
        .description('【我方对敌方出战角色造成[火元素伤害]或[雷元素伤害]时，】伤害值+2。；[useCnt]')
        .handle((status, event) => {
            if (!event.eDmgedHero.isFront) return;
            return {
                addDmgCdt: 2,
                triggers: ['Pyro-dmg', 'Electro-dmg'],
                exec: () => status.minusUseCnt(),
            }
        }),

    117: () => status('激化领域').combatStatus().type(STATUS_TYPE.AddDamage).icon('#').useCnt(2).useCnt(3, 'v3.4.0')
        .description('【我方对敌方出战角色造成[雷元素伤害]或[草元素伤害]时，】伤害值+1。；[useCnt]')
        .handle((status, event) => {
            if (!event.eDmgedHero.isFront) return;
            return {
                addDmgCdt: 1,
                triggers: ['Dendro-dmg', 'Electro-dmg'],
                exec: () => status.minusUseCnt(),
            }
        }),

    122: (useCnt: number = 1) => status('生命之契').heroStatus().icon('#')
        .type(STATUS_TYPE.Usage).useCnt(useCnt).maxCnt(MAX_USE_COUNT)
        .description('【所附属角色受到治疗时：】此效果每有1次[可用次数]，就消耗1次，以抵消1点所受到的治疗。（无法抵消复苏或分配生命值引发的治疗）；[useCnt]')
        .description('【所附属角色受到治疗时：】此效果每有1次[可用次数]，就消耗1次，以抵消1点所受到的治疗。（无法抵消复苏、获得最大生命值或分配生命值引发的治疗）；[useCnt]', 'v5.0.0')
        .handle((status, event) => {
            const { heal, hidx } = event;
            if ((heal[hidx] ?? 0) <= 0) return;
            return {
                triggers: 'pre-heal',
                exec: () => {
                    const reduceHeal = Math.min(status.useCnt, heal[hidx]);
                    heal[hidx] -= reduceHeal;
                    status.minusUseCnt(reduceHeal);
                },
            }
        }),

    169: (cnt: number = 1) => status('高效切换').combatStatus().icon(STATUS_ICON.Buff)
        .useCnt(cnt).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.Usage).from(301029)
        .description('【我方下次执行「切换角色」行动时：】少花费1个元素骰。；[useCnt]')
        .handle((status, event) => {
            const { switchHeroDiceCnt = 0 } = event;
            if (switchHeroDiceCnt == 0) return;
            return {
                minusDiceHero: 1,
                triggers: 'minus-switch',
                exec: () => status.minusUseCnt(),
            }
        }),

    170: (cnt: number = 1) => status('敏捷切换').combatStatus().icon(STATUS_ICON.Special)
        .useCnt(cnt).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.Usage)
        .description('【我方下次执行「切换角色」行动时：】将此次切换视为「[快速行动]」而非「[战斗行动]」。；[useCnt]')
        .handle((status, event) => {
            if (event.isQuickAction) return;
            return {
                isQuickAction: true,
                triggers: 'minus-switch-from',
                exec: () => status.minusUseCnt(),
            }
        }),

    171: () => status('完成冒险！').combatStatus().useCnt(1).maxCnt(MAX_USE_COUNT).icon(STATUS_ICON.Special).description('已完成过一次冒险。'),

    172: (cnt: number = 1) => status('战斗计划').heroStatus().useCnt(cnt).maxCnt(MAX_USE_COUNT)
        .type(STATUS_TYPE.Usage).icon(STATUS_ICON.Special)
        .description('所附属角色下次使用技能少花费1个元素骰。；[useCnt]')
        .handle((status, event) => ({
            triggers: isCdt(event.isMinusDiceSkill, 'skill'),
            minusDiceSkill: { skill: [0, 0, 1] },
            exec: () => status.minusUseCnt(),
        })),

    173: () => enchantStatus(ELEMENT_TYPE.Cryo).name('元素附魔：冰').icon('#').roundCnt(2),

    174: () => enchantStatus(ELEMENT_TYPE.Hydro).name('元素附魔：水').icon('#').roundCnt(2),

    175: () => enchantStatus(ELEMENT_TYPE.Pyro).name('元素附魔：火').icon('#').roundCnt(2),

    176: () => enchantStatus(ELEMENT_TYPE.Electro).name('元素附魔：雷').icon('#').roundCnt(2),

    201: () => status('费用增加').attachment().icon(STATUS_ICON.DebuffCountered03)
        .useCnt(1).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.Usage)
        .description('每层使打出此卡牌多花费1个元素骰。（可叠加，没有上限）')
        .handle(status => ({ addDiceCard: status.useCnt })),

    202: (cnt: number = 1) => status('费用降低').attachment().icon(STATUS_ICON.DebuffCountered02)
        .useCnt(cnt).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.Usage)
        .description('每层使打出此卡牌少花费1个元素骰。（可叠加，没有上限）')
        .handle(status => ({ minusDiceCard: status.useCnt })),

    203: (cnt: number = 1) => shieldCombatStatus('护盾', cnt, MAX_USE_COUNT),

    204: () => status('电击').attachment().icon(STATUS_ICON.DebuffCountered05)
        .useCnt(1).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.Attack)
        .description('【结束阶段：】如果此牌在手牌中，则对我方生命值最高角色造成等同于自身层数的[穿透伤害]。(可叠加，没有上限）')
        .handle((status, event) => {
            event.cmds.attack(status.useCnt, DAMAGE_TYPE.Pierce, { isOppo: false, target: CMD_MODE.MaxHp });
            return { triggers: 'phase-end' }
        }),

    206: () => status('赋能').attachment().icon(STATUS_ICON.DebuffCountered04).type(STATUS_TYPE.Usage)
        .description('此牌费用改为花费对应数量的任意元素骰。；【[调和]此牌时：】转换的元素类型改为[万能元素骰]。')
        .handle(() => ({
            triggers: 'reconcile',
            diceEl: DICE_COST_TYPE.Omni,
            cardDiceType: COST_TYPE.Any,
        })),

    207: () => status('不可调和').attachment().icon(STATUS_ICON.DebuffCountered06).type(STATUS_TYPE.Usage)
        .description('此牌无法进行调和。'),

    208: () => status('无效化').attachment().icon(STATUS_ICON.DebuffCountered01).type(STATUS_TYPE.Usage)
        .description('此牌打出效果无效。')
        .handle(() => ({ triggers: 'card', isInvalid: true })),

    209: () => status('打磨利刃').heroStatus().useCnt(1).maxCnt(MAX_USE_COUNT)
        .icon(STATUS_ICON.Special).type(STATUS_TYPE.AddDamage)
        .description('所附属角色下次造成的伤害+1。；[useCnt]')
        .handle(status => ({ triggers: 'skill-dmg', addDmg: 1, exec: () => status.minusUseCnt() })),

    210: (cnt: number = 1) => status('抗性').heroStatus().useCnt(cnt).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.Barrier)
        .description('【所附属角色受到伤害时：】抵消1点伤害。（可叠加，没有上限）'),

    213: () => elementAtkUp(ELEMENT_TYPE.Cryo).icon('#'),

    214: () => elementAtkUp(ELEMENT_TYPE.Hydro).icon('#'),

    215: () => elementAtkUp(ELEMENT_TYPE.Pyro).icon('#'),

    216: () => elementAtkUp(ELEMENT_TYPE.Electro).icon('#'),

    217: () => elementAtkUp(ELEMENT_TYPE.Anemo).icon('#'),

    218: () => status('召唤物伤害增加').combatStatus().type(STATUS_TYPE.AddDamage)
        .useCnt(1).maxCnt(MAX_USE_COUNT).icon(STATUS_ICON.Buff)
        .description('我方召唤物下一次造成的伤害+1。（可叠加，无上限）')
        .handle((status, event) => ({
            triggers: isCdt(event.isSummon != -1, 'dmg'),
            addDmgCdt: 1,
            exec: () => status.minusUseCnt(),
        })),

    111012: () => status('冰莲').combatStatus().type(STATUS_TYPE.Barrier).useCnt(2)
        .description('【我方出战角色受到伤害时：】抵消1点伤害。；[useCnt]'),

    111021: (isTalent: boolean = false) => status('猫爪护盾').combatStatus().type(STATUS_TYPE.Shield)
        .useCnt(isTalent ? 2 : 1).description('为我方出战角色提供1点[护盾]。').talent(isTalent),

    111031: () => status('寒冰之棱').combatStatus().type(STATUS_TYPE.Attack).useCnt(3)
        .description('【我方切换角色后：】造成2点[冰元素伤害]。；[useCnt]').icon('ski,2')
        .handle(status => ({
            damage: 2,
            element: DAMAGE_TYPE.Cryo,
            triggers: 'switch-from',
            exec: () => status.minusUseCnt(),
        })),

    111041: (isTalent: boolean = false) => status('重华叠霜领域').combatStatus()
        .roundCnt(2).roundCnt(3, 'v4.2.0', isTalent).talent(isTalent).icon(STATUS_ICON.Enchant)
        .description(`我方单手剑、双手剑或长柄武器角色造成的[物理伤害]变为[冰元素伤害]${isTalent ? '，「普通攻击」造成的伤害+1' : ''}。；[roundCnt]`)
        .type(STATUS_TYPE.Enchant).type(isTalent, STATUS_TYPE.AddDamage)
        .handle((status, event) => {
            if (!([WEAPON_TYPE.Sword, WEAPON_TYPE.Claymore, WEAPON_TYPE.Polearm] as WeaponType[]).includes(event.hero.weaponType)) return;
            return {
                triggers: 'skilltype1',
                addDmgType1: isCdt(status.isTalent, 1),
                attachEl: ELEMENT_TYPE.Cryo,
            }
        }),

    111052: (rcnt: number = 1, addDmg: number = 0) => enchantStatus(ELEMENT_TYPE.Cryo, addDmg).roundCnt(rcnt),

    111054: () => status('神里流·霰步').heroStatus().icon(STATUS_ICON.Buff).useCnt(1).roundCnt(1)
        .type(STATUS_TYPE.AddDamage, STATUS_TYPE.Sign, STATUS_TYPE.Round)
        .description('本回合内，所附属角色下次「普通攻击」造成的伤害+1。')
        .handle(status => ({ triggers: 'skilltype1', addDmgType1: 1, exec: () => status.minusUseCnt() })),

    111061: () => status('冷酷之心').heroStatus().icon(STATUS_ICON.ElementAtkUp).useCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage, STATUS_TYPE.Sign)
        .description('【所附属角色使用〖ski,1〗时：】移除此状态，使本次伤害+3。', 'v7.3.0', 'v2')
        .description('【所附属角色使用〖ski,1〗时：】移除此状态，使本次伤害+2。', 'v3.8.0', 'vlatest')
        .handle((status, _, ver) => ({
            triggers: 'skilltype2',
            addDmgCdt: (ver.lt('v3.8.0') || ver.gte('v7.3.0')) && !ver.isOffline ? 2 : 3,
            exec: () => status.minusUseCnt(),
        })),

    111071: (isTalent: boolean = false) => status('冰翎').combatStatus().icon(STATUS_ICON.ElementAtkUp).useCnt(2).useCnt(3, 'v4.2.0').perCnt(1, isTalent)
        .type(STATUS_TYPE.AddDamage).talent(isTalent)
        .description(`我方角色造成的[冰元素伤害]+1。（包括角色引发的‹1冰元素›扩散的伤害）；[useCnt]${isTalent ? '；我方角色通过「普通攻击」触发此效果时，不消耗「[可用次数]」。（每回合1次）' : ''}`)
        .handle((status, event) => {
            const { skill } = event;
            if (!skill?.isHeroSkill) return;
            return {
                addDmgCdt: 1,
                triggers: ['Cryo-dmg', 'Cryo-dmg-Swirl'],
                exec: () => {
                    if (status.perCnt > 0 && skill.type == SKILL_TYPE.Normal) status.minusPerCnt();
                    else status.minusUseCnt();
                }
            }
        }),

    111082: () => status('度厄真符').combatStatus().icon('ski,2').useCnt(3).type(STATUS_TYPE.Attack)
        .description('【我方角色使用技能后：】如果该角色生命值未满，则治疗该角色2点。；[useCnt]')
        .handle((status, event) => {
            const { hero, skill } = event;
            if (skill?.id == 11083 || !hero.isHurt) return;
            return {
                triggers: 'after-skill',
                heal: 2,
                exec: () => status.minusUseCnt()
            }
        }),

    111091: () => shieldCombatStatus('安眠帷幕护盾'),

    111092: () => status('飞星').combatStatus().icon('ski,1').useCnt(0).maxCnt(MAX_USE_COUNT).addCnt(2)
        .type(STATUS_TYPE.Attack, STATUS_TYPE.Usage, STATUS_TYPE.Accumulate)
        .description('【我方角色使用技能后：】累积1枚「晚星」。；如果「晚星」已有至少4枚，则消耗4枚「晚星」，造成1点[冰元素伤害]。（生成此出战状态的技能，也会触发此效果）；【重复生成此出战状态时：】累积2枚「晚星」。')
        .handle((status, event) => {
            const { trigger } = event;
            const isDmg = status.useCnt >= 4 && trigger == 'after-skill';
            const triggers: Trigger[] = ['skill'];
            if (isDmg) triggers.push('after-skill');
            return {
                triggers,
                damage: isCdt(isDmg, 1),
                element: DAMAGE_TYPE.Cryo,
                exec: () => {
                    if (trigger == 'skill') status.addUseCnt();
                    else if (trigger == 'after-skill') status.minusUseCnt(4);
                }
            }
        }),

    111101: () => status('瞬时剪影').heroStatus().icon('cryo-dice').useCnt(2).type(STATUS_TYPE.Attack).iconBg(DEBUFF_BG_COLOR)
        .description(`【结束阶段：】对所附属角色造成1点[冰元素伤害]\\；如果[可用次数]仅剩余1且所附属角色具有[冰元素附着]，则此伤害+1。；[useCnt]`)
        .handle((status, event) => {
            const isAddDmg = event.hero.attachElement.includes(ELEMENT_TYPE.Cryo) && status.useCnt == 1;
            return {
                damage: 1 + +isAddDmg,
                element: DAMAGE_TYPE.Cryo,
                isSelf: true,
                triggers: 'phase-end',
                exec: () => status.minusUseCnt(),
            }
        }),

    111111: () => status('寒烈的惩裁').heroStatus().icon('ski,1').useCnt(2).type(STATUS_TYPE.Attack, STATUS_TYPE.AddDamage)
        .description('【角色进行「普通攻击」时：】如果角色生命至少为6，则此技能少花费1个[冰元素骰]，伤害+1，且对自身造成1点[穿透伤害]。；如果角色生命不多于5，则使此伤害+1，并且技能结算后治疗角色2点。；[useCnt]')
        .handle((status, event) => {
            const { hero, hidx } = event;
            const res: StatusBuilderHandleRes = hero.hp >= 6 ? { pdmg: 1, hidxs: hidx, isSelf: true } : { heal: 2 };
            return {
                triggers: 'skilltype1',
                minusDiceSkill: isCdt(hero.hp >= 6, { skilltype1: [1, 0, 0], elDice: ELEMENT_TYPE.Cryo }),
                addDmgCdt: 1,
                ...res,
                exec: () => status.minusUseCnt(),
            }
        }),

    111112: () => status('余威冰锥').combatStatus().icon('ski,2').useCnt(1).type(STATUS_TYPE.Attack)
        .description('【我方选择行动前：】造成2点[冰元素伤害]。；[useCnt]')
        .handle(status => ({
            damage: 2,
            element: DAMAGE_TYPE.Cryo,
            triggers: 'action-start',
            exec: () => status.minusUseCnt(),
        })),

    111121: () => status('佩伊刻计').heroStatus().icon(STATUS_ICON.Buff).useCnt(0)
        .type(STATUS_TYPE.Attack, STATUS_TYPE.Usage, STATUS_TYPE.Accumulate)
        .description('【我方每抓1张牌后：】此牌累积1层「压力阶级」。；【所附属角色使用〖ski,1〗时：】如果「压力阶级」至少有2层，则移除此效果，使技能少花费1元素骰，且如果此技能结算后「压力阶级」至少有3层，则再额外造成3点[物理伤害]。')
        .description('【我方每抓1张牌后：】此牌累积1层「压力阶级」。；【所附属角色使用〖ski,1〗时：】如果「压力阶级」至少有2层，则移除此效果，使技能少花费1元素骰，且如果此技能结算后「压力阶级」至少有4层，则再额外造成3点[物理伤害]。', 'v7.3.0', 'v5')
        .description('【我方每抓1张牌后：】此牌累积1层「压力阶级」。；【所附属角色使用〖ski,1〗时：】如果「压力阶级」至少有2层，则移除此效果，使技能少花费1元素骰，且如果此技能结算后「压力阶级」至少有4层，则再额外造成2点[物理伤害]。', 'v6.5.0')
        .handle((status, event, ver) => {
            const { trigger } = event;
            return {
                triggers: ['drawcard', 'after-skilltype2'],
                minusDiceSkill: isCdt(status.useCnt >= 2, { skilltype2: [0, 0, 1] }),
                damage: isCdt(status.useCnt >= (ver.lt('v7.3.0') ? 4 : 3) && trigger == 'after-skilltype2', ver.lt('v6.5.0') && !ver.isOffline ? 2 : 3),
                element: DAMAGE_TYPE.Physical,
                exec: () => {
                    if (trigger == 'after-skilltype2' && status.useCnt >= 2) {
                        status.dispose();
                    } else if (trigger == 'drawcard') {
                        status.addUseCnt();
                    }
                }
            }
        }),

    111122: () => status('潜猎模式').heroStatus().icon('ski,2').roundCnt(2).type(STATUS_TYPE.Usage).notResetPerCnt()
        .description('【我方抓3张牌后：】提供1点[护盾]，保护所附属角色。（可叠加，最多叠加至2点〔\\；当前已抓{pct}张牌 〕）。；【所附属角色使用「普通攻击」或「元素战技」后：】将[当前元素骰费用]最高的至多2张手牌置于牌库底，然后抓等量的牌。；[roundCnt]')
        .description('【我方抓3张牌后：】提供1点[护盾]，保护所附属角色。（可叠加，最多叠加至2点〔\\；当前已抓{pct}张牌 〕）。；【所附属角色使用「普通攻击」或「元素战技」后：】将至多2张手牌置于牌库底，然后抓等量的牌。；[roundCnt]', 'v5')
        .handle((status, event, ver) => {
            const { hero, hidx, hcardsCnt, trigger, cmds } = event;
            const triggers: Trigger[] = ['skilltype1', 'skilltype2'];
            const shield = hero.heroStatus.get(111123);
            if (!shield || shield.useCnt < shield.maxCnt) triggers.push('drawcard');
            return {
                triggers,
                isAddTask: true,
                exec: () => {
                    if (trigger.includes('skilltype')) {
                        cmds.putCard({ cnt: 2, mode: ver.isOffline ? CMD_MODE.Random : CMD_MODE.HighHandCard })
                            .getCard(Math.min(hcardsCnt, 2));
                    } else if (trigger == 'drawcard' && status.minusPerCnt() == -3) {
                        status.setPerCnt();
                        cmds.getStatus(111123, { hidxs: hidx });
                    }
                }
            }
        }),

    111123: () => shieldHeroStatus('潜猎护盾', 1, 2),

    111131: (cnt: number = 2) => status('洞察破绽').combatStatus().useCnt(cnt).maxCnt(MAX_USE_COUNT).icon('#').type(STATUS_TYPE.Usage)
        .description('【我方角色使用技能后：】此效果每有1层，就有10%的概率生成【sts111133】。如果生成了【sts111133】，就使此效果层数减半。（向下取整）')
        .handle((status, event) => {
            const { random, trigger, cmds } = event;
            if (trigger != 'skill' || random(9) >= status.useCnt) return;
            cmds.getStatus(111133);
            return { triggers: 'skill', exec: () => status.setUseCnt(Math.floor(status.useCnt / 2)) }
        }),

    111133: () => status('强攻破绽').combatStatus().useCnt(1).icon('#')
        .type(STATUS_TYPE.Usage, STATUS_TYPE.MultiDamage, STATUS_TYPE.Sign)
        .description('【我方造成技能伤害时：】移除此状态，使本次伤害加倍。')
        .handle(status => ({ multiDmgCdt: 2, triggers: 'skill', exec: () => status.minusUseCnt() })),

    111141: nightSoul({ roundCnt: 2 }),

    111142: () => shieldCombatStatus('白曜护盾', 1, MAX_USE_COUNT).icon('ski,1').icon('#'),

    111143: () => status('伊兹帕帕').combatStatus().roundCnt(2)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Attack, STATUS_TYPE.Round).icon('#')
        .description('【我方角色受到伤害后：】减少1点【hro】的「夜魂值」，生成1层【sts111142】。；当【hro】获得「夜魂值」并使自身「夜魂值」等于2时，优先对敌方出战角色造成1点[冰元素伤害]。；[roundCnt]')
        .handle((status, event) => {
            const { trigger, heros, cmds, source } = event;
            const hero = heros.get(status.id);
            if (!hero) return;
            const nightSoul = hero.heroStatus.get(111141);
            if (!nightSoul) return;
            if (trigger == 'getdmg-after') {
                if (nightSoul.useCnt == 0) return;
                cmds.consumeNightSoul(hero.hidx).getStatus(111142);
                return { triggers: trigger }
            }
            if (trigger == 'getNightSoul' && source == nightSoul.id && nightSoul.useCnt == 2) {
                return { triggers: trigger, damage: 1, element: DAMAGE_TYPE.Cryo, isPriority: true }
            }
        }),

    111156: () => status('鎏金殿堂（生效中）').heroStatus().roundCnt(1)
        .type(STATUS_TYPE.Sign, STATUS_TYPE.AddDamage).icon(STATUS_ICON.AtkUp).from(111152)
        .description('本回合中，所附属角色下次造成的伤害+2。')
        .handle(status => ({ triggers: 'skill-dmg', addDmg: 2, exec: () => status.dispose() })),

    111157: () => status('白浪拂沙（生效中）').heroStatus().useCnt(1)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(111154)
        .description('所附属角色下次使用技能时少花费1个元素骰。')
        .handle((status, event) => ({
            triggers: isCdt(event.isMinusDiceSkill, 'skill'),
            minusDiceSkill: { skill: [0, 0, 1] },
            exec: () => status.dispose(),
        })),

    111158: () => status('一捧绿野（生效中）').heroStatus().useCnt(1)
        .type(STATUS_TYPE.Sign, STATUS_TYPE.AddDamage).icon(STATUS_ICON.AtkUp).from(111155)
        .description('所附属角色下次造成的伤害+1。')
        .handle(status => ({ triggers: 'skill-dmg', addDmg: 1, exec: () => status.dispose() })),

    111162: () => status('七相一闪').heroStatus().roundCnt(1)
        .type(STATUS_TYPE.Enchant, STATUS_TYPE.Usage, STATUS_TYPE.NonDestroy, STATUS_TYPE.Show).icon('ski,1')
        .description('【所附属角色使用「普通攻击」时：】造成的[物理伤害]变为[冰元素伤害]。若可能，消耗至多2点*[蛇之狡谋]，每消耗1点，则少花费1个[无色元素骰]。；自身元素爆发切换为【rsk11165】。；[roundCnt]')
        .handle((status, event) => {
            const { hero: { spEnergy, hidx, UI }, skill, minusDiceSkill, isMinusDiceSkill, cmds, trigger } = event;
            const triggers: Trigger[] = ['enter', 'destroy'];
            if (isMinusDiceSkill) triggers.push('skilltype1');
            return {
                triggers,
                minusDiceSkill: { skilltype1: [0, Math.min(2, spEnergy), 0] },
                attachEl: ELEMENT_TYPE.Cryo,
                exec: () => {
                    if (['enter', 'destroy'].includes(trigger)) {
                        const isEnter = +(trigger == 'enter');
                        cmds.changeSkill(hidx, 11163 + isEnter * 2, 2);
                        UI.src = UI.srcs[isEnter];
                        return;
                    }
                    cmds.getEnergy(minusDiceSkill.find(([eid]) => eid == status.entityId)![1] - skill!.rawDiceCost, { hidxs: hidx, isSp: true });
                }
            }
        }),

    111164: () => status('死河渡断').heroStatus().icon(STATUS_ICON.AtkUp).useCnt(1).type(STATUS_TYPE.AddDamage, STATUS_TYPE.Sign)
        .description('所附属角色下次造成的伤害+1。')
        .handle(status => ({ triggers: 'skill-dmg', addDmg: 1, exec: () => status.dispose() })),

    111171: () => status('灵风').combatStatus().icon('ski,1').useCnt(1).type(STATUS_TYPE.Usage)
        .description('【我方角色「普通攻击」后：】该角色本回合下次「普通攻击」少花费2个[无色元素骰]。；[useCnt]')
        .handle((status, event) => {
            const statuses = [111174];
            if (event.talent) statuses.push(111175);
            return { triggers: 'skilltype1', status: statuses, exec: () => status.minusUseCnt() }
        }),

    111172: () => status('鹰翎心得').combatStatus().icon('ski,2').useCnt(2).type(STATUS_TYPE.Usage)
        .description('我方角色「普通攻击」少花费1个元素骰。；[useCnt]')
        .handle((status, event) => ({
            triggers: isCdt(event.isMinusDiceSkill, 'skilltype1'),
            minusDiceSkill: { skilltype1: [0, 0, 1] },
            exec: () => status.minusUseCnt(),
        })),

    111173: () => status('速射牵制（生效中）').combatStatus().icon(STATUS_ICON.Buff).useCnt(1).type(STATUS_TYPE.AddDamage)
        .description('我方造成的[物理伤害]+1。；[useCnt]')
        .handle(status => ({ triggers: 'Physical-dmg', addDmgCdt: 1, exec: () => status.minusUseCnt() })),

    111174: () => status('侦明').heroStatus().icon(STATUS_ICON.Buff).roundCnt(1).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign)
        .description('本回合所附属角色下次「普通攻击」少花费2个[无色元素骰]。')
        .handle((status, event) => ({
            triggers: isCdt(event.isMinusDiceSkill, 'skilltype1'),
            minusDiceSkill: { skilltype1: [0, 2, 0] },
            exec: () => status.dispose(),
        })),

    111175: () => status('爆裂信标').heroStatus().icon(STATUS_ICON.Buff)
        .roundCnt(1).type(STATUS_TYPE.AddDamage, STATUS_TYPE.Sign)
        .description('本回合所附属角色下次「普通攻击」造成的[物理伤害]+2。')
        .handle((status, event) => ({
            triggers: isCdt(event.skill?.type == SKILL_TYPE.Normal, 'Physical-dmg'),
            addDmgCdt: 2,
            exec: () => status.dispose(),
        })),

    111176: () => status('鹰翎祝念').combatStatus().icon(STATUS_ICON.Buff).useCnt(2).type(STATUS_TYPE.Attack)
        .description('我方角色「普通攻击」后治疗自身1点。；[useCnt]')
        .handle(status => ({
            triggers: 'after-skilltype1',
            heal: 1,
            exec: () => status.minusUseCnt(),
        })),

    111181: () => status('奇谋').heroStatus().icon('ski,1').roundCnt(2).type(STATUS_TYPE.Usage, STATUS_TYPE.Enchant)
        .description('所附属角色造成的[物理伤害]变为[冰元素伤害]。；【所附属角色使用普通攻击后：】附属5层【sts111182】。；【所附属角色以外的我方造成伤害时：】附属1层【sts111183】\\；如果造成的伤害不低于3，则额外附属2层【sts111183】。；【所附属角色切换至后台时：】移除【sts111181】、【sts111182】以及【sts111183】。；[roundCnt]')
        .handle((status, event) => {
            const { cmds, allDmg, trigger, hero: { heroStatus, hidx }, skill } = event;
            if (trigger == 'after-skilltype1') cmds.getStatus(111182, { hidxs: hidx });
            else if (trigger == 'dmg-after' && (!skill?.isHeroSkill || getHidById(skill.id) != getHidById(status.id))) {
                cmds.getStatus([[111183, allDmg >= 3 ? 3 : 1]], { hidxs: hidx });
            }
            return {
                triggers: ['dmg-after', 'after-skilltype1', 'switch-from'],
                attachEl: DAMAGE_TYPE.Cryo,
                exec: () => {
                    if (trigger != 'switch-from') return;
                    heroStatus.get(111182)?.dispose();
                    heroStatus.get(111183)?.dispose();
                    status.dispose();
                }
            }
        }),

    111182: () => status('欢悦').heroStatus().useCnt(5).maxCnt(10).type(STATUS_TYPE.Usage)
        .description('最多累计10层。；此效果每有5层，使用【crd111184】时，少花费一个[冰元素骰]。')
        .handle((status, { hcard }) => ({ minusDiceCard: isCdt(hcard?.id == 111184, Math.floor(status.useCnt / 5)) })),

    111183: (cnt: number = 1) => status('争胜').heroStatus().useCnt(cnt).maxCnt(9).type(STATUS_TYPE.AddDamage)
        .description('最多累计9层。；【所附属角色使用〖rsk11184〗或〖ski,2〗时：】消耗此牌全部层数，每消耗3层，本次造成的伤害+1。')
        .handle((status, event) => {
            const { skill } = event;
            if (skill?.id != 11184 && skill?.id != 11183) return;
            return {
                triggers: 'skill',
                addDmgCdt: Math.floor(status.useCnt / 3),
                exec: () => status.dispose(),
            }
        }),

    111185: () => readySkillStatus('镂骨彻心（准备中）', 11184),

    112021: (isTalent: boolean = false) => status('雨帘剑').combatStatus().useCnt(2).useCnt(3, isTalent)
        .type(STATUS_TYPE.Barrier).talent(isTalent).barrierCdt(3).barrierCdt(2, ver => (ver.gte('v4.2.0') || ver.isOffline) && isTalent)
        .description(`【我方出战角色受到至少为${isTalent ? 2 : 3}的伤害时：】抵消1点伤害。；[useCnt]`)
        .description(`【我方出战角色受到至少为3的伤害时：】抵消1点伤害。；[useCnt]`, 'v4.2.0'),

    112022: () => status('虹剑势').combatStatus().icon('ski,2').useCnt(3).type(STATUS_TYPE.Attack)
        .description('【我方角色「普通攻击」后：】造成1点[水元素伤害]。；[useCnt]')
        .description('【我方角色「普通攻击」后：】造成2点[水元素伤害]。；[useCnt]', 'v3.6.0')
        .handle((status, _, ver) => ({
            damage: isCdt(ver.lt('v3.6.0') && !ver.isOffline, 2, 1),
            element: DAMAGE_TYPE.Hydro,
            triggers: 'after-skilltype1',
            exec: () => status.minusUseCnt(),
        })),

    112031: () => status('虚影').combatStatus().useCnt(1).type(STATUS_TYPE.Barrier).summonId()
        .description('【我方出战角色受到伤害时：】抵消1点伤害。；[useCnt]'),

    112032: () => status('泡影').combatStatus().icon('ski,2').useCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.MultiDamage, STATUS_TYPE.Sign)
        .description('【我方造成技能伤害时：】移除此状态，使本次伤害加倍。')
        .handle(status => ({ multiDmgCdt: 2, triggers: 'skill', exec: () => status.minusUseCnt() })),

    112041: () => status('远程状态').heroStatus().icon('ski,3').type(STATUS_TYPE.Usage, STATUS_TYPE.Sign)
        .description('【所附属角色进行[重击]后：】目标角色附属【sts112043】。')
        .handle((_, { isChargedAtk }) => ({ statusOppo: isCdt(isChargedAtk, 112043), triggers: 'skilltype1' })),

    112042: () => status('近战状态').heroStatus().icon('ski,1').roundCnt(2).perCnt(2)
        .type(STATUS_TYPE.Round, STATUS_TYPE.AddDamage, STATUS_TYPE.Enchant)
        .description('角色造成的[物理伤害]转换为[水元素伤害]。；【角色进行[重击]后：】目标角色附属【sts112043】。；角色对附属有【sts112043】的角色造成的伤害+1;；【角色对已附属有断流的角色使用技能后：】对下一个敌方后台角色造成1点[穿透伤害]。（每回合至多2次）；[roundCnt]')
        .handle((status, event) => {
            const { isChargedAtk, eheros, trigger, cmds, hidx } = event;
            const isDuanliu = eheros.getFront().heroStatus.has(112043);
            const hidxs = eheros.getNextBackHidx();
            const isPdmg = status.perCnt > 0 && isDuanliu && hidxs.length && trigger == 'skill';
            const triggers: Trigger[] = ['skill'];
            if (status.roundCnt == 1) triggers.push('phase-end');
            if (isChargedAtk) cmds.getStatus(112043, { isOppo: true });
            return {
                triggers,
                pdmg: isCdt(isPdmg, 1),
                hidxs: isCdt(isPdmg, hidxs),
                addDmgCdt: isCdt(isDuanliu, 1),
                attachEl: ELEMENT_TYPE.Hydro,
                exec: () => {
                    if (trigger == 'phase-end') return cmds.getStatus(112041, { hidxs: hidx });
                    if (isPdmg) status.minusPerCnt();
                },
            }
        }),

    112043: () => status('断流').heroStatus().icon('ski,2').iconBg(DEBUFF_BG_COLOR).roundCnt(2, 'v4.1.0')
        .type(STATUS_TYPE.Attack, STATUS_TYPE.Usage, STATUS_TYPE.NonDestroy).type(ver => ver.gte('v4.1.0'), STATUS_TYPE.Sign)
        .description('【所附属角色被击倒后：】对所在阵营的出战角色附属【断流】。')
        .handle((status, event, ver) => {
            const { hero, hidx, eheros, trigger, cmds } = event;
            const triggers: Trigger[] = ['killed'];
            const isTalent = !!eheros.get(status.id)?.talentSlot && (ver.lt('v4.1.0') && !ver.isOffline || hero.isFront);
            if (isTalent) triggers.push('phase-end');
            return {
                triggers,
                pdmg: isCdt(isTalent, 1),
                hidxs: isCdt(isTalent, hidx),
                isSelf: isCdt(isTalent, true),
                exec: () => {
                    if (trigger != 'killed') return;
                    status.dispose();
                    cmds.getStatus(112043);
                }
            }
        }),

    112052: () => status('仪来羽衣').heroStatus().icon('ski,2').roundCnt(2).type(STATUS_TYPE.Attack, STATUS_TYPE.AddDamage)
        .description('所附属角色「普通攻击」造成的伤害+1。；【所附属角色「普通攻击」后：】治疗所有我方角色1点。；[roundCnt]')
        .handle((_, event) => {
            const { heros, trigger } = event;
            return {
                addDmgType1: 1,
                triggers: ['skilltype1', 'after-skilltype1'],
                heal: isCdt(trigger == 'after-skilltype1', 1),
                hidxs: heros.allHidxs(),
            }
        }),

    112061: () => status('泷廻鉴花').heroStatus().icon(STATUS_ICON.ElementAtkUp).useCnt(3).useCnt(2, 'v4.1.0')
        .type(STATUS_TYPE.AddDamage, STATUS_TYPE.Enchant)
        .description('所附属角色「普通攻击」造成的伤害+1，造成的[物理伤害]变为[水元素伤害]。；[useCnt]')
        .handle(status => ({
            addDmgType1: 1,
            triggers: 'skilltype1',
            attachEl: ELEMENT_TYPE.Hydro,
            exec: () => status.minusUseCnt(),
        })),

    112071: () => readySkillShieldStatus('苍鹭护盾'),

    112072: (isTalent: boolean = false) => status('赤冕祝祷').combatStatus().icon('ski,2').roundCnt(2).perCnt(1).perCnt(0b11, isTalent)
        .type(STATUS_TYPE.Attack, STATUS_TYPE.AddDamage, STATUS_TYPE.Enchant).talent(isTalent)
        .description(`我方角色「普通攻击」造成的伤害+1。；我方单手剑、双手剑或长柄武器角色造成的[物理伤害]变为[水元素伤害]。；【我方切换角色后：】造成1点[水元素伤害]。（每回合1次）；${isTalent ? '【我方角色「普通攻击」后：】造成1点[水元素伤害]。（每回合1次）；' : ''}[roundCnt]`)
        .handle((status, event) => {
            const { hero, trigger } = event;
            const isWeapon = ([WEAPON_TYPE.Sword, WEAPON_TYPE.Claymore, WEAPON_TYPE.Polearm] as WeaponType[]).includes(hero.weaponType);
            let isDmg = false;
            const triggers: Trigger[] = ['skilltype1'];
            if (trigger == 'switch-from') {
                isDmg = (status.perCnt >> 0 & 1) == 1;
                if (isDmg) triggers.push('switch-from');
            } else if (trigger == 'after-skilltype1' && status.isTalent) {
                isDmg = (status.perCnt >> 1 & 1) == 1;
                if (isDmg) triggers.push('after-skilltype1');
            }
            return {
                triggers,
                addDmgType1: 1,
                damage: isCdt(isDmg, 1),
                element: DAMAGE_TYPE.Hydro,
                attachEl: isCdt(isWeapon, ELEMENT_TYPE.Hydro),
                exec: () => {
                    const trg = ['switch-from', 'after-skilltype1'].indexOf(trigger);
                    if (trg > -1) status.setPerCnt(status.perCnt & ~(1 << trg));
                },
            }
        }),

    112074: () => readySkillStatus('苍鹭震击', 12074, 112071),

    112081: () => status('金杯的丰馈').combatStatus().icon('ski,1').type(STATUS_TYPE.Usage, STATUS_TYPE.Sign)
        .description('【敌方角色受到绽放反应时：】我方不再生成【sts116】，而是改为召唤【smn112082】。')
        .handle((_, event) => {
            const { trigger, source } = event;
            if (trigger == 'pre-get-status' && source == 116) return { triggers: trigger, isInvalid: true }
            return { triggers: 'Bloom-oppo', summon: 112082, isAddTask: false }
        }),

    112083: () => status('永世流沔').heroStatus().icon('ski,2').useCnt(1).type(STATUS_TYPE.Attack).iconBg(DEBUFF_BG_COLOR)
        .description('【结束阶段：】对所附属角色造成2点[水元素伤害]。；[useCnt]')
        .description('【结束阶段：】对所附属角色造成3点[水元素伤害]。；[useCnt]', 'v5.6.0')
        .handle((status, _, ver) => ({
            damage: isCdt(ver.lt('v5.6.0') && !ver.isOffline, 3, 2),
            element: DAMAGE_TYPE.Hydro,
            isSelf: true,
            triggers: 'phase-end',
            exec: () => status.minusUseCnt(),
        })),

    112091: (act: number = 1) => status('破局').heroStatus().useCnt(1).maxCnt(3).addCnt(act)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Accumulate, STATUS_TYPE.ConditionalEnchant).icon(STATUS_ICON.Enchant)
        .description('此状态初始具有1层「破局」\\；重复附属时，叠加1层「破局」。「破局」最多可以叠加到3层。；【结束阶段：】叠加1层「破局」。；【所附属角色「普通攻击」时：】如果「破局」已有2层，则消耗2层「破局」，使造成的[物理伤害]转换为[水元素伤害]，并抓1张牌。')
        .handle((status, event) => {
            const { trigger, cmds, skill } = event;
            const triggers: Trigger[] = [];
            if (status.useCnt < status.maxCnt) triggers.push('phase-end');
            if (status.useCnt >= 2) triggers.push('skilltype1');
            if (trigger == 'skilltype1') cmds.getCard(1);
            return {
                triggers,
                attachEl: isCdt(status.useCnt >= 2 && skill?.type == SKILL_TYPE.Normal, ELEMENT_TYPE.Hydro),
                exec: () => {
                    if (trigger == 'skilltype1') status.minusUseCnt(2);
                    else if (trigger == 'phase-end') status.addUseCnt();
                }
            }
        }),

    112092: () => status('玄掷玲珑').combatStatus().icon('ski,2').roundCnt(2).type(STATUS_TYPE.Attack)
        .description('【我方角色「普通攻击」后：】造成1点[水元素伤害]。；[roundCnt]')
        .description('【我方角色「普通攻击」后：】造成2点[水元素伤害]。；[roundCnt]', 'v4.6.1')
        .handle((_s, _e, ver) => ({
            damage: (ver.lt('v4.6.1') && !ver.isOffline) ? 2 : 1,
            element: DAMAGE_TYPE.Hydro,
            triggers: 'after-skilltype1',
        })),

    112101: (cnt: number = 1) => status('源水之滴').combatStatus().useCnt(cnt).maxCnt(3).type(STATUS_TYPE.Attack).icon('#')
        .description('【〖hro〗进行「普通攻击」后：】治疗【hro】2点，然后如果【hro】是我方「出战角色」，则[准备技能]：【rsk12104】。；[useCnt]')
        .handle((status, event) => {
            const { heros, skill, cmds } = event;
            if (skill?.id != 12101) return;
            const hero = heros.get(status.id);
            if (hero?.isFront) cmds.getStatus(112102);
            return {
                heal: 2,
                hidxs: hero?.hidx,
                triggers: 'after-skilltype1',
                exec: () => status.minusUseCnt(),
            }
        }),

    112102: () => readySkillStatus('衡平推裁', 12104),

    112103: () => status('遗龙之荣').heroStatus().icon(STATUS_ICON.Buff).useCnt(2).type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage)
        .description('角色造成的伤害+1。；[useCnt]')
        .handle(status => ({ addDmg: 1, triggers: 'skill', exec: () => status.minusUseCnt() })),

    112114: () => status('普世欢腾').combatStatus().icon('ski,2').roundCnt(2).type(STATUS_TYPE.Usage)
        .description('【我方出战角色受到伤害或治疗后：】叠加1点【sts112115】。；[roundCnt]')
        .handle((_, event) => (event.cmds.getStatus(112115), { triggers: isCdt(event.dmgedHidx == event.hero.hidx, ['getdmg', 'heal']) })),

    112115: () => status('狂欢值').combatStatus().useCnt(1).maxCnt(MAX_USE_COUNT)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage).icon('#')
        .description('我方造成的伤害+1。（包括角色引发的扩散伤害）；[useCnt]')
        .handle((status, event) => {
            const { skill, trigger } = event;
            return {
                triggers: ['dmg', 'dmg-Swirl'],
                addDmg: 1,
                addDmgCdt: isCdt(!skill?.isHeroSkill || trigger == 'dmg-Swirl', 1),
                exec: () => status.minusUseCnt(),
            }
        }),

    112116: () => status('万众瞩目').heroStatus().icon(STATUS_ICON.Special).useCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage, STATUS_TYPE.Enchant)
        .description('【角色进行「普通攻击」时：】使角色造成的造成的[物理伤害]变为[水元素伤害]。如果角色处于「荒」形态，则治疗我方所有后台角色1点\\；如果角色处于「芒」形态，则此伤害+2，但是对一位受伤最少的我方角色造成1点[穿透伤害]。；[useCnt]')
        .handle((status, event) => {
            const { hero: { tags }, heros } = event;
            const res: StatusHandleRes = tags.includes(HERO_TAG.ArkheOusia) ?
                { heal: 1, hidxs: heros.getBackHidxs() } :
                { addDmgCdt: 2, pdmg: 1, hidxs: heros.getMinHurtHidxs(), isSelf: true };
            return {
                attachEl: ELEMENT_TYPE.Hydro,
                triggers: 'skilltype1',
                ...res,
                exec: () => status.minusUseCnt()
            }
        }),

    112134: () => readySkillStatus('满满心意药剂冲击', 12135),

    112135: () => status('静养').combatStatus().useCnt(2).type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage).icon('#')
        .description('我方「元素战技」或召唤物造成的伤害+1。；[useCnt]')
        .handle((status, event) => {
            const { isSummon, skill } = event;
            return {
                addDmgCdt: isCdt(isSummon != -1, 1),
                addDmgType2: 1,
                triggers: isCdt(isSummon != -1 || skill?.type == SKILL_TYPE.Elemental, 'dmg'),
                exec: () => status.minusUseCnt(),
            }
        }),

    112136: () => status('细致入微的诊疗').heroStatus().useCnt(3)
        .type(STATUS_TYPE.Hide, STATUS_TYPE.Usage, STATUS_TYPE.NonDestroy)
        .handle((status, event) => {
            const { hidx, source, sourceHidx, cmds, heros } = event;
            if (hidx != sourceHidx || source != 122 || heros.get(status.id)?.isDie) return;
            cmds.addMaxHp(1, hidx);
            return { triggers: 'status-destroy', exec: () => status.minusUseCnt() }
        }),

    112141: nightSoul(),

    112143: () => status('啃咬目标').heroStatus().useCnt(1).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.AddDamage).icon('#')
        .description('【受到〖hro〗或〖smn112144〗伤害时：】移除此效果，每层使此伤害+2。（层数可叠加，没有上限）')
        .handle((status, event) => {
            const { isSummon, source } = event;
            if (isSummon != 112144 && source != getHidById(status.id)) return;
            return { triggers: 'getdmg', getDmg: 2 * status.useCnt, exec: () => status.dispose() }
        }),

    112151: () => status('西风之眷').combatStatus().icon('ski,2').useCnt(2).type(STATUS_TYPE.Usage)
        .description('【我方出战角色受到伤害后：】生成1层【sts203】。；[useCnt]')
        .handle(status => ({ triggers: 'getdmg-after', status: 203, exec: () => status.minusUseCnt() })),

    112152: () => status('雾雨秘迹').combatStatus().icon('ski,1').useCnt(1).type(STATUS_TYPE.Usage)
        .description('【敌方切换角色后：】对敌方出战角色造成1点[水元素伤害]。；【我方切换角色后：】生成1个随机基础元素骰。；[useCnt]')
        .handle((status, event) => {
            const { trigger, cmds } = event;
            if (trigger == 'switch') cmds.getDice(1, { mode: CMD_MODE.Random });
            else cmds.attack(1, DAMAGE_TYPE.Hydro);
            return { triggers: ['switch', 'switch-oppo'], exec: () => status.minusUseCnt() }
        }),

    112171: () => status('月之领域').combatStatus().icon('ski,2').useCnt(3).type(STATUS_TYPE.Usage)
        .description('【敌方受到[月感电]时：】额外赋予敌方随机3张手牌【sts204】，我方[月感电]造成的伤害+2，我方【smn205】造成的伤害改为3。；【敌方受到[月绽放]时：】赋予我方随机手牌【sts202】次数改为3。；【敌方受到[月结晶]时：】生成的【crd211】数量改为3。')
        .handle((status, event) => {
            const { cmds, summons, trigger } = event;
            if (trigger == 'LunarElectroCharged-oppo') cmds.getStatus(204, { cnt: 3, isOppo: true });
            else if (trigger == 'LunarBloom') cmds.getStatus(202, { cnt: 3 });
            else if (trigger == 'LunarCrystallize') cmds.getCard(2, { card: 211 });
            return {
                triggers: ['LunarElectroCharged-oppo', 'LunarBloom-oppo', 'LunarCrystallize-oppo'],
                addDmgCdt: isCdt(trigger == 'LunarElectroCharged-oppo', 2),
                exec: () => {
                    if (trigger == 'LunarElectroCharged-oppo') {
                        const smn = summons.get(205);
                        if (smn) smn.damage = 3;
                    }
                    status.minusUseCnt();
                }
            }
        }),

    112172: () => status('引力涟漪').combatStatus().icon('ski,1').useCnt(2).type(STATUS_TYPE.Attack)
        .description(`【结束阶段：】造成1点[水元素伤害]。；[useCnt]`)
        .handle(status => ({
            triggers: 'phase-end',
            damage: 1,
            element: DAMAGE_TYPE.Hydro,
            exec: () => status.minusUseCnt(),
        })),

    112173: () => status('抗性').combatStatus().useCnt(1).type(STATUS_TYPE.Barrier, STATUS_TYPE.Sign)
        .description('【我方出战角色受到伤害时：】抵消1点伤害。'),

    112174: () => status('引力干涉').combatStatus().roundCnt(1).useCnt(1).type(STATUS_TYPE.Round, STATUS_TYPE.Attack)
        .description('敌方受到[月感电]/[月绽放]/[月结晶]反应后：造成1点[雷元素伤害]/[草元素伤害]/[岩元素伤害]。（每回合1次，不可叠加）')
        .handle((status, event) => {
            const { trigger, cmds } = event;
            if (trigger == 'LunarElectroCharged-oppo') cmds.attack(1, DAMAGE_TYPE.Electro);
            else if (trigger == 'LunarBloom-oppo') cmds.attack(1, DAMAGE_TYPE.Dendro);
            else if (trigger == 'LunarCrystallize-oppo') cmds.attack(1, DAMAGE_TYPE.Geo);
            return {
                triggers: ['LunarElectroCharged-oppo', 'LunarBloom-oppo', 'LunarCrystallize-oppo'],
                exec: () => status.minusUseCnt(),
            }
        }),

    113011: () => enchantStatus(ELEMENT_TYPE.Pyro).roundCnt(2),

    113022: () => status('旋火轮').combatStatus().icon('ski,2').useCnt(2).type(STATUS_TYPE.Attack)
        .description('【我方角色使用技能后：】造成2点[火元素伤害]。；[useCnt]')
        .handle((status, event) => ({
            triggers: isCdt(event.skill?.id != 13023, 'after-skill'),
            damage: 2,
            element: DAMAGE_TYPE.Pyro,
            exec: () => status.minusUseCnt(),
        })),

    113031: (isTalent: boolean = false) => status('鼓舞领域').combatStatus().icon('ski,2').roundCnt(2)
        .type(STATUS_TYPE.Attack, STATUS_TYPE.Usage, STATUS_TYPE.AddDamage).talent(isTalent)
        .description(`【我方角色使用技能时：】${isTalent ? '' : '如果该角色生命值至少为7，则'}使此伤害额外+2\\；技能结算后，如果该角色生命值不多于6，则治疗该角色2点。；[roundCnt]`)
        .handle((status, { hero: { hp }, trigger }) => ({
            triggers: ['skill', 'after-skill'],
            addDmgCdt: isCdt(hp >= 7 || status.isTalent, 2),
            heal: isCdt(hp < 7 && trigger == 'after-skill', 2),
        })),

    113041: () => status('兔兔伯爵').combatStatus().useCnt(1).type(STATUS_TYPE.Barrier).summonId()
        .description('【我方出战角色受到伤害时：】抵消2点伤害。；[useCnt]').barrierCnt(2),

    113051: (isTalent: boolean = false) => status('庭火焰硝').heroStatus().icon(STATUS_ICON.ElementAtkUp)
        .useCnt(3).useCnt(2, 'v4.7.0').useCnt(3, 'v4.7.0', isTalent).useCnt(2, 'v4.2.0')
        .type(STATUS_TYPE.AddDamage, STATUS_TYPE.Enchant).type(isTalent, STATUS_TYPE.Attack).talent(isTalent)
        .description(`所附属角色「普通攻击」伤害+1，造成的[物理伤害]变为[火元素伤害]。${isTalent ? '；【所附属角色使用「普通攻击」后：】造成1点[火元素伤害]。' : ''}；[useCnt]`)
        .handle((status, event) => ({
            triggers: ['skilltype1', 'after-skilltype1'],
            addDmgType1: 1,
            damage: isCdt(status.isTalent && event.trigger == 'after-skilltype1', 1),
            element: DAMAGE_TYPE.Pyro,
            attachEl: ELEMENT_TYPE.Pyro,
            exec: () => status.isTalent != (event.trigger == 'skilltype1') && status.minusUseCnt(),
        })),

    113052: () => status('琉金火光').combatStatus().icon('ski,2').roundCnt(2).type(STATUS_TYPE.Attack)
        .description('【hro】以外的我方角色使用技能后：造成1点[火元素伤害]。；[roundCnt]')
        .handle((status, event) => {
            if (event.hero.id == getHidById(status.id)) return;
            return { triggers: 'after-skill', damage: 1, element: DAMAGE_TYPE.Pyro }
        }),

    113061: (isTalent: boolean = false) => status('爆裂火花').heroStatus().icon(STATUS_ICON.AtkUp).useCnt(1).useCnt(2, isTalent)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage).talent(isTalent)
        .description('【所附属角色进行[重击]时：】少花费1个[火元素骰]，并且伤害+1。；[useCnt]')
        .handle((status, event) => {
            if (!event.isChargedAtk) return;
            return {
                triggers: 'skilltype1',
                addDmgCdt: 1,
                minusDiceSkill: { skilltype1: [1, 0, 0], elDice: ELEMENT_TYPE.Pyro },
                exec: () => status.minusUseCnt(),
            }
        }),

    113063: () => status('轰轰火花').combatStatus().icon('ski,2').useCnt(2).type(STATUS_TYPE.Attack).iconBg(DEBUFF_BG_COLOR)
        .description('【所在阵营的角色使用技能后：】对所在阵营的出战角色造成2点[火元素伤害]。；[useCnt]')
        .handle(status => ({
            damage: 2,
            element: DAMAGE_TYPE.Pyro,
            isSelf: true,
            triggers: 'after-skill',
            exec: () => status.minusUseCnt(),
        })),

    113071: () => status('彼岸蝶舞').heroStatus().icon(STATUS_ICON.AtkUp).roundCnt(2).type(STATUS_TYPE.AddDamage, STATUS_TYPE.Enchant)
        .description('所附属角色造成的[物理伤害]变为[火元素伤害]，且角色造成的[火元素伤害]+1。；【所附属角色进行[重击]时：】目标角色附属【sts113072】。；[roundCnt]')
        .handle((_, { isChargedAtk, cmds }) => ({
            addDmg: 1,
            attachEl: ELEMENT_TYPE.Pyro,
            triggers: 'skill',
            exec: () => isChargedAtk && cmds.getStatus(113072, { isOppo: true }),
        })),

    113072: () => status('血梅香').heroStatus().useCnt(1).type(STATUS_TYPE.Attack).icon(STATUS_ICON.Dot)
        .description('【结束阶段：】对所附属角色造成1点[火元素伤害]。；[useCnt]')
        .handle(status => ({
            damage: 1,
            element: DAMAGE_TYPE.Pyro,
            isSelf: true,
            triggers: 'phase-end',
            exec: () => status.minusUseCnt(),
        })),

    113081: () => status('丹火印').heroStatus().icon(STATUS_ICON.AtkUp).useCnt(1).maxCnt(2).maxCnt(0, 'v4.2.0').type(STATUS_TYPE.AddDamage)
        .description('【角色进行[重击]时：】造成的伤害+2。；[useCnt]')
        .handle((status, event) => {
            if (!event.isChargedAtk) return;
            return {
                triggers: 'skilltype1',
                addDmgCdt: 2,
                exec: () => status.minusUseCnt(),
            }
        }),

    113082: () => status('灼灼').heroStatus().icon('ski,2').roundCnt(2).perCnt(1).type(STATUS_TYPE.Round, STATUS_TYPE.Usage)
        .description('【角色进行[重击]时：】少花费1个[火元素骰]。（每回合1次）；【结束阶段：】角色附属【sts113081】。；[roundCnt]')
        .handle((status, event) => {
            const { isChargedAtk, isMinusDiceSkill, trigger, cmds, hidx } = event;
            const triggers: Trigger[] = ['phase-end'];
            if (isMinusDiceSkill && isChargedAtk && status.perCnt > 0) triggers.push('skilltype1');
            return {
                triggers,
                isAddTask: trigger == 'phase-end',
                minusDiceSkill: isCdt(isChargedAtk && status.perCnt > 0, { skilltype1: [1, 0, 0], elDice: ELEMENT_TYPE.Pyro }),
                exec: () => {
                    if (trigger == 'phase-end') cmds.getStatus(113081, { hidxs: hidx });
                    else if (trigger == 'skilltype1') status.minusPerCnt();
                }
            }
        }),

    113092: () => readySkillStatus('焚落踢', 13095).icon('ski,2'),

    113094: () => status('净焰剑狱之护').combatStatus().useCnt(1).type(STATUS_TYPE.Barrier, STATUS_TYPE.Usage).summonId(113093)
        .description('【〖hro〗在我方后台，我方出战角色受到伤害时：】抵消1点伤害\\；然后，如果【hro】生命值至少为7，则对其造成1点[穿透伤害]。')
        .handle((status, event) => {
            const { restDmg, heros, hidx, trigger } = event;
            const hid = getHidById(status.id);
            const hero = heros.get(hid);
            if (trigger == 'enter') {
                status.variables[STATUS_TYPE.Barrier] = +!hero?.isFront;
                return { notLog: true }
            }
            if (trigger == 'switch-to') {
                status.variables[STATUS_TYPE.Barrier] = +(heros[hidx].id != hid);
                return { notLog: true }
            }
            if (restDmg <= 0 || !hero || hero.isFront || hero.isDie) return;
            return {
                restDmg: restDmg - 1,
                pdmg: isCdt(hero.hp >= 7, 1),
                isSelf: true,
                hidxs: isCdt(hero.hp >= 7, hero.hidx),
                exec: () => status.minusUseCnt(),
            }
        }),

    113102: () => status('隐具余数').heroStatus().icon(STATUS_ICON.Buff).useCnt(1).maxCnt(3).type(STATUS_TYPE.Attack, STATUS_TYPE.AddDamage)
        .description('「隐具余数」最多可以叠加到3层。；【角色使用〖ski,2〗时：】每层「隐具余数」使伤害+1。技能结算后，耗尽「隐具余数」，每层治疗角色1点。')
        .handle((status, event) => ({
            triggers: ['skilltype2', 'after-skilltype2'],
            addDmgCdt: status.useCnt,
            heal: isCdt(event.trigger == 'after-skilltype2', status.useCnt),
            exec: () => event.trigger == 'after-skilltype2' && status.dispose(),
        })),

    113111: () => shieldCombatStatus('烈烧佑命护盾', 1, 3),

    113112: (isTalent: boolean = false) => status('炽火大铠').combatStatus().icon('ski,2').type(STATUS_TYPE.Attack)
        .useCnt(2).useCnt(3, isTalent).talent(isTalent)
        .description('【我方角色「普通攻击」后：】造成1点[火元素伤害]，生成【sts113111】。；[useCnt]')
        .handle((status, event) => ({
            damage: 1,
            element: DAMAGE_TYPE.Pyro,
            triggers: 'after-skilltype1',
            exec: () => {
                status.minusUseCnt();
                event.cmds.getStatus(113111);
            },
        })),

    113121: () => shieldCombatStatus('热情护盾'),

    113123: () => status('氛围烈焰').combatStatus().icon('ski,2').useCnt(2).type(STATUS_TYPE.Attack)
        .description('【我方宣布结束时：】如果我方的手牌数量不多于1，则造成1点[火元素伤害]。；[useCnt]')
        .handle((status, event) => {
            if (event.hcardsCnt > 1) return;
            return {
                triggers: 'end-phase',
                damage: 1,
                element: DAMAGE_TYPE.Pyro,
                exec: () => status.minusUseCnt(),
            }
        }),

    113132: () => status('二重毁伤弹').combatStatus().icon('ski,2').useCnt(2).type(STATUS_TYPE.Attack).iconBg(DEBUFF_BG_COLOR)
        .description('【所在阵营切换角色后：】对切换到的角色造成1点[火元素伤害]。；[useCnt]')
        .handle(status => ({
            damage: 1,
            element: DAMAGE_TYPE.Pyro,
            isSelf: true,
            triggers: 'switch-from',
            exec: () => status.minusUseCnt(),
        })),

    113134: () => status('尖兵协同战法（生效中）').combatStatus().icon(STATUS_ICON.Buff).useCnt(2)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage)
        .description('我方造成的[火元素伤害]或[雷元素伤害]+1。（包括角色引发的扩散伤害）；[useCnt]')
        .handle(status => ({
            triggers: ['Pyro-dmg', 'Electro-dmg', 'Pyro-dmg-Swirl', 'Electro-dmg-Swirl'],
            addDmgCdt: 1,
            exec: () => status.minusUseCnt(),
        })),

    113141: () => status('血债勒令').combatStatus().useCnt(3).useCnt(5, 'v6.2.0').type(STATUS_TYPE.Usage).icon('#')
        .description('【我方角色受伤后：】我方受到伤害的角色和敌方【hro】均附属2层【sts122】。；[useCnt]')
        .description('【我方角色受伤后：】我方受到伤害的角色和敌方【hro】均附属1层【sts122】。；[useCnt]', 'v6.2.0')
        .handle((status, event, ver) => {
            const { hidx = -1, heros, eheros, getdmg, cmds } = event;
            const hidxs: number[] = [];
            for (let i = 0; i < getdmg.length; ++i) {
                if (hidxs.length >= status.useCnt) break;
                const hi = (hidx + i) % heros.length;
                if ((getdmg[hi] ?? -1) > -1) hidxs.push(hi);
            }
            cmds.getStatus([[122, ver.lt('v6.2.0') ? 1 : 2]], { hidxs });
            const ehero = eheros.get(status.id);
            if (ehero) cmds.getStatus([[122, ver.lt('v6.2.0') ? 1 : 2]], { hidxs: ehero.hidx, isOppo: true });
            return { triggers: 'getdmg', cmds, exec: () => status.minusUseCnt(hidxs.length) }
        }),

    113151: nightSoul({ isAccumate: false }),

    113152: () => status('死生之炉').heroStatus().useCnt(2).icon('ski,2').icon('#')
        .type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage)
        .description('我方全体角色的技能不消耗「夜魂值」。；我方全体角色「普通攻击」造成的伤害+1。；[useCnt]')
        .handle((status, event) => ({
            triggers: ['skilltype1', 'other-skilltype1', 'pre-consumeNightSoul'],
            addDmgCdt: 1,
            isInvalid: true,
            exec: () => status.minusUseCnt(Math.min(status.useCnt, Math.max(1, event.restDmg)))
        })),

    113153: () => status('诸火武装·焚曜之环').combatStatus().icon('ski,1').icon('#')
        .type(STATUS_TYPE.Attack)
        .description('【我方其他角色使用「普通攻击」或[特技]后：】消耗【hro】1点「夜魂值」，造成1点[火元素伤害]。（【hro】退出【sts113151】后销毁）')
        .handle((status, event) => {
            const { heros, cmds, trigger, source } = event;
            if (trigger == 'status-destroy' && source == 113151) {
                return { triggers: trigger, exec: () => status.dispose() }
            }
            const hid = getHidById(status.id);
            if (source == hid) return;
            return {
                triggers: ['after-skilltype1', 'after-skilltype5'],
                damage: 1,
                element: DAMAGE_TYPE.Pyro,
                exec: () => cmds.consumeNightSoul(heros.get(hid)?.hidx),
            }
        }),

    113157: () => readySkillStatus('驰轮车·疾驰（生效中）', 13155),

    113158: () => status('驰轮车·疾驰（生效中）').combatStatus().useCnt(1)
        .icon(STATUS_ICON.Special).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign)
        .description('【行动阶段开始时：】生成2个[万能元素骰]。')
        .handle((status, event) => ({
            triggers: 'phase-start',
            isAddTask: true,
            exec: () => {
                status.minusUseCnt();
                event.cmds.getDice(2, { element: DICE_COST_TYPE.Omni });
            },
        })),

    113161: () => status('舞兽之法').heroStatus().useCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign, STATUS_TYPE.ReadySkill).icon('ski,1')
        .description('我方选择行动前，如果所附属角色为出战角色，则使用技能【rsk13164】。')
        .handle((status, event) => {
            if (!event.hero.isFront) return;
            return { triggers: 'useReadySkill', skill: 13164, exec: () => status.dispose() }
        }),

    113162: () => status('猊兽·文仔').heroStatus().useCnt(2).type(STATUS_TYPE.Usage).icon('ski,2')
        .description('所附属角色的「元素战技」少花费1个元素骰，造成的伤害+1。；【所附属角色使用「元素战技」时：】如果当前生命值不低于5，则不消耗[可用次数]，改为对所附属角色造成1点[穿透伤害]。；[useCnt]')
        .handle((status, event) => {
            const { hero: { hp }, hidx } = event;
            return {
                triggers: 'skilltype2',
                minusDiceSkill: { skilltype2: [0, 0, 1] },
                addDmgType2: 1,
                pdmg: isCdt(hp >= 5, 1),
                isSelf: true,
                hidxs: hidx,
                exec: () => hp < 5 && status.minusUseCnt(),
            }
        }),

    113163: () => readySkillStatus('踏云献瑞', 13164),

    113171: () => status('白化之是').combatStatus().useCnt(4).icon('ski,2').type(STATUS_TYPE.Attack)
        .description('【我方角色使用技能后：】造成1点[火元素伤害]。；[useCnt]')
        .handle((status, event) => ({
            damage: 1,
            element: DAMAGE_TYPE.Pyro,
            triggers: isCdt(event.skill?.id != 13173, 'after-skill'),
            exec: () => status.minusUseCnt(),
        })),

    113172: () => status('黑度之否').combatStatus().useCnt(1).icon('#').type(STATUS_TYPE.Attack)
        .description('【我方宣布结束时：】造成3点[火元素伤害]。；[useCnt]')
        .handle(status => ({
            damage: 3,
            element: DAMAGE_TYPE.Pyro,
            triggers: 'end-phase',
            exec: () => status.minusUseCnt(),
        })),

    113173: () => status('白焰之龙（生效中）').combatStatus().useCnt(4).type(STATUS_TYPE.AddDamage)
        .description('我方造成的伤害+1。；[useCnt]').icon('ski,2')
        .handle(status => ({ triggers: 'dmg', addDmgCdt: 1, exec: () => status.minusUseCnt() })),

    113174: () => status('黑蚀之龙（生效中）').combatStatus().type(STATUS_TYPE.AddDamage).icon('#')
        .description('我方【hro】与【sts113172】造成的伤害+2。')
        .handle((status, event) => {
            const { source } = event;
            if (source != getHidById(status.id) && source != 113172) return;
            return { triggers: 'dmg', addDmgCdt: 2 }
        }),

    113175: () => status('精质转变').heroStatus().useCnt(1).icon(STATUS_ICON.Special).type(STATUS_TYPE.Attack, STATUS_TYPE.Sign)
        .description('【所附属角色下次使用「普通攻击」后：】造成1点[火元素伤害]。；所附属角色下次使用「元素战技」后：生成1层【sts169】。')
        .handle((status, event) => {
            const { cmds, trigger } = event;
            if (trigger == 'after-skilltype1') cmds.attack(1, DAMAGE_TYPE.Pyro);
            else if (trigger == 'skilltype2') cmds.getStatus(169);
            return { triggers: ['after-skilltype1', 'skilltype2'], exec: () => status.minusUseCnt() }
        }),

    113176: () => status('升华赞歌（生效中）').combatStatus().useCnt(3).roundCnt(1).type(STATUS_TYPE.AddDamage).icon(STATUS_ICON.Special)
        .description('本回合敌方受到的[火元素伤害]+1。（扩散伤害除外）；[useCnt]')
        .handle(status => ({
            triggers: 'Pyro-getdmg-oppo',
            addDmgCdt: 1,
            exec: () => status.minusUseCnt(),
        })),

    113177: () => status('升华赞歌（生效中）').combatStatus().useCnt(1).type(STATUS_TYPE.AddDamage).icon(STATUS_ICON.Special)
        .description('我方【hro】为出战角色时，我方下次造成的蒸发与融化伤害+3。；[useCnt]')
        .handle((status, event) => {
            if (!event.heros.get(status.id)?.isFront) return;
            return { triggers: ['Melt', 'Vaporize'], addDmgCdt: 3, exec: () => status.minusUseCnt() }
        }),

    113181: () => status('虚己之赐').heroStatus().icon('ski,1').roundCnt(1).perCnt(1).type(STATUS_TYPE.AddDamage, STATUS_TYPE.Round)
        .description('本回合下次造成的伤害+1。；【所附属角色造成伤害后：】回合结束时，自身升变为【sts113182】。；[roundCnt]')
        .handle((status, event) => ({
            triggers: status.perCnt > 0 ? 'skill-dmg' : 'phase-end',
            addDmg: isCdt(status.perCnt > 0, 1),
            exec: () => {
                const { trigger, cmds } = event;
                if (trigger == 'skill-dmg') status.minusPerCnt();
                else if (status.perCnt <= 0) cmds.getStatus(113182);
            }
        })),

    113182: () => status('圣祝之引').heroStatus().useCnt(2).type(STATUS_TYPE.AddDamage)
        .description('造成的伤害+2。；[useCnt]')
        .handle(status => ({ triggers: 'skill-dmg', addDmg: 2, exec: () => status.minusUseCnt() })),

    113183: (cnt: number = 1) => status('默观颂祷').combatStatus().icon('ski,2').useCnt(cnt).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.Attack)
        .description('【我方角色造成伤害后：】造成等额的[穿透伤害]。；[useCnt]')
        .handle((status, event) => ({
            triggers: isCdt(event.skill?.isHeroSkill, 'dmg-after'),
            damage: event.allDmg * (event.heros.get(status.id)?.equipments.some(e => e.id == 213182) ? 2 : 1),
            element: DAMAGE_TYPE.Pierce,
            hidxs: event.eheros.frontHidx,
            exec: () => status.minusUseCnt(),
        })),

    114021: (cnt: number = 2) => status('雷狼').heroStatus().icon('ski,2').roundCnt(cnt).type(STATUS_TYPE.Attack)
        .description('【所附属角色使用「普通攻击」或「元素战技」后：】造成2点[雷元素伤害]。；[roundCnt]')
        .handle(() => ({
            damage: 2,
            element: DAMAGE_TYPE.Electro,
            triggers: ['after-skilltype1', 'after-skilltype2'],
        })),

    114032: (isTalent: boolean = false) => enchantStatus(ELEMENT_TYPE.Electro, +isTalent).roundCnt(2 + +isTalent).talent(isTalent),

    114041: () => status('启途誓使').heroStatus().icon('ski,2').useCnt(0).maxCnt(MAX_STATUS_COUNT)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Enchant, STATUS_TYPE.Accumulate)
        .description('【结束阶段：】累积1级「凭依」，如果「凭依」级数至少为8，则「凭依」级数-6。；【根据「凭依」级数，提供效果：】；大于等于2级：[物理伤害]转化为[雷元素伤害];；大于等于4级：造成的伤害+2。')
        .description('【结束阶段：】累积1级「凭依」。；【根据「凭依」级数，提供效果：】；大于等于2级：[物理伤害]转化为[雷元素伤害];；大于等于4级：造成的伤害+2;；大于等于6级：「凭依」级数-4。', 'v4.8.0')
        .handle((status, event, ver) => {
            const { trigger } = event;
            const isAttachEl = status.useCnt >= 2;
            const triggers: Trigger[] = ['phase-end', 'skilltype3'];
            if (ver.gte('v4.8.0') || ver.isOffline) triggers.push('skilltype2');
            return {
                triggers,
                addDmg: isCdt(status.useCnt >= 4, 2),
                attachEl: isCdt(isAttachEl, ELEMENT_TYPE.Electro),
                isUpdateAttachEl: isAttachEl,
                exec: () => {
                    if (trigger == 'phase-end' || trigger == 'skilltype2') status.addUseCnt();
                    else if (trigger == 'skilltype3') status.addUseCnt(2);
                    if (ver.lt('v4.8.0') && !ver.isOffline) {
                        if (status.useCnt >= 6) status.minusUseCnt(4);
                    } else if (trigger == 'phase-end' && status.useCnt >= 8) {
                        status.minusUseCnt(6);
                    }
                }
            }
        }),

    114051: () => readySkillShieldStatus('捉浪·涛拥之守').handle((_s, { cmds }, ver) => {
        if (ver.gte('v4.2.0') || ver.isOffline) return;
        cmds.getStatus(114052);
        return { triggers: 'getdmg' }
    }),

    114052: () => status('奔潮引电').heroStatus().icon(STATUS_ICON.Special)
        .useCnt(2).roundCnt(1).type(STATUS_TYPE.Round, STATUS_TYPE.Usage)
        .description('本回合内所附属的角色「普通攻击」少花费1个[无色元素骰]。；[useCnt]')
        .handle((status, event) => ({
            triggers: isCdt(event.isMinusDiceSkill, 'skilltype1'),
            minusDiceSkill: { skilltype1: [0, 1, 0] },
            exec: () => status.minusUseCnt(),
        })),

    114053: () => status('雷兽之盾').combatStatus().icon('ski,2').roundCnt(2).type(STATUS_TYPE.Attack, STATUS_TYPE.Barrier)
        .description('【我方角色「普通攻击」后：】造成1点[雷元素伤害]。；【我方角色受到至少为3的伤害时：】抵消其中1点伤害。；[roundCnt]')
        .handle((_, event) => {
            const { restDmg } = event;
            if (restDmg >= 0) return { triggers: 'reduce-dmg', restDmg: restDmg < 3 ? restDmg : restDmg - 1 }
            return { triggers: 'after-skilltype1', damage: 1, element: DAMAGE_TYPE.Electro }
        }),

    114055: () => readySkillStatus('踏潮', 14054, 114051),

    114063: () => status('鸣煌护持').heroStatus().icon(STATUS_ICON.AtkUp).useCnt(2).type(STATUS_TYPE.AddDamage)
        .description('所附属角色「元素战技」和「元素爆发」造成的伤害+1。；[useCnt]')
        .handle((status, event) => ({
            addDmgType2: 1,
            addDmgType3: 1,
            triggers: isCdt(event.hasDmg, ['skilltype2', 'skilltype3']),
            exec: () => status.minusUseCnt(),
        })),

    114072: () => status('诸愿百眼之轮').heroStatus().icon('ski,2').useCnt(0).maxCnt(3).type(STATUS_TYPE.AddDamage, STATUS_TYPE.Accumulate)
        .description('【其他我方角色使用「元素爆发」后：】累积1点「愿力」。（最多累积3点）；【所附属角色使用〖ski,2〗时：】消耗所有「愿力」，每点「愿力」使造成的伤害+1。')
        .handle((status, event) => ({
            triggers: ['other-skilltype3', 'skilltype3'],
            exec: () => {
                const { trigger } = event;
                if (trigger == 'skilltype3') status.setUseCnt();
                else if (trigger == 'other-skilltype3') status.addUseCnt();
            }
        })),

    114082: () => status('遣役之仪').heroStatus().icon(STATUS_ICON.Special).roundCnt(1)
        .type(STATUS_TYPE.Round, STATUS_TYPE.Usage, STATUS_TYPE.Sign)
        .description('本回合中，所附属角色下次施放【ski,1】时少花费2个元素骰。')
        .handle((status, event) => ({
            triggers: isCdt(event.isMinusDiceSkill, 'skilltype2'),
            minusDiceSkill: { skilltype2: [0, 0, 2] },
            exec: () => status.dispose(),
        })),

    114083: () => status('天狐霆雷').combatStatus().icon('ski,2').useCnt(1).type(STATUS_TYPE.Attack, STATUS_TYPE.Sign)
        .description('【我方选择行动前：】造成3点[雷元素伤害]。；[useCnt]')
        .handle(status => ({
            damage: 3,
            element: DAMAGE_TYPE.Electro,
            triggers: 'action-start',
            exec: () => status.minusUseCnt(),
        })),

    114091: () => status('引雷').heroStatus().icon(STATUS_ICON.Debuff).useCnt(2).addCnt(1).maxCnt(4)
        .type(STATUS_TYPE.Round, STATUS_TYPE.AddDamage)
        .description('此状态初始具有2层「引雷」\\；重复附属时，叠加1层「引雷」。「引雷」最多可以叠加到4层。；【结束阶段：】叠加1层「引雷」。；【所附属角色受到〖ski,1〗或〖smn114092〗伤害时：】移除此状态，每层「引雷」使此伤害+1。')
        .description('此状态初始具有2层「引雷」\\；重复附属时，叠加1层「引雷」。「引雷」最多可以叠加到4层。；【结束阶段：】叠加1层「引雷」。；【所附属角色受到〖ski,1〗伤害时：】移除此状态，每层「引雷」使此伤害+1。', 'v5.1.0', 'v1')
        .handle((status, event, ver) => {
            const { skill, isSummon, trigger } = event;
            const triggers: Trigger[] = ['phase-end'];
            if (skill?.id == 14092 || (ver.gte('v5.1.0') && isSummon == 114092)) triggers.push('getdmg');
            return {
                triggers,
                getDmg: status.useCnt,
                exec: () => {
                    if (trigger == 'phase-end') status.addUseCnt();
                    else if (trigger == 'getdmg') status.dispose();
                },
            }
        }),

    114111: () => status('越袚草轮').combatStatus().icon('ski,1').useCnt(3).perCnt(1).type(STATUS_TYPE.Attack)
        .description('【我方切换角色后：】造成1点[雷元素伤害]，治疗我方受伤最多的角色1点。（每回合1次）；[useCnt]')
        .handle((status, event) => {
            if (status.perCnt <= 0) return;
            event.cmds.heal(1, { target: CMD_MODE.MaxHurt });
            return {
                damage: 1,
                element: DAMAGE_TYPE.Electro,
                triggers: 'switch-from',
                exec: () => {
                    status.minusUseCnt();
                    status.minusPerCnt();
                }
            }
        }),

    114121: () => status('夜巡').heroStatus().icon('ski,1').roundCnt(1).type(STATUS_TYPE.Usage, STATUS_TYPE.Enchant)
        .description('角色受到【ski,1】以外的治疗时，改为附属等量的【sts122】。；【所附属角色使用普通攻击时：】造成的[物理伤害]变为[雷元素伤害]，并使自身附属2层【sts122】。')
        .handle((_, event) => {
            const { heal, hidx, skill, trigger, cmds } = event;
            const triggers: Trigger[] = ['skilltype1'];
            if (trigger == 'skilltype1') {
                cmds.getStatus([[122, 2]], { hidxs: hidx });
            } else if (trigger == 'pre-heal' && skill?.id != 14122 && heal[hidx] > 0) {
                triggers.push('pre-heal');
                cmds.getStatus([[122, heal[hidx]]], { hidxs: hidx });
                heal[hidx] = -1;
            }
            return { triggers, isAddTask: false, attachEl: ELEMENT_TYPE.Electro }
        }),

    114122: () => status('破夜的明焰（生效中）').heroStatus().icon(STATUS_ICON.AtkUp).useCnt(1).maxCnt(3).type(STATUS_TYPE.AddDamage)
        .description('所附属角色下次造成的伤害+1。；（可叠加，最多叠加到+3）')
        .handle(status => ({ triggers: 'skill-dmg', addDmg: status.useCnt, exec: () => status.dispose() })),

    114131: () => status('寂想瞑影').heroStatus().icon('ski,2').roundCnt(2)
        .type(STATUS_TYPE.Enchant, STATUS_TYPE.AddDamage, STATUS_TYPE.Attack)
        .description('【所附属角色使用「普通攻击」时：】造成的[物理伤害]变为[雷元素伤害]，伤害+1，少花费1个[无色元素骰]，并且对敌方生命值最低的角色造成1点[穿透伤害]。；[roundCnt]')
        .handle((_, event) => ({
            triggers: 'after-skilltype1',
            attachEl: ELEMENT_TYPE.Electro,
            addDmgType1: 1,
            minusDiceSkill: { skilltype1: [0, 1, 0] },
            pdmg: 1,
            hidxs: event.eheros.getMinHpHidxs(),
        })),

    114132: () => status('轰雷凝集').heroStatus().icon(STATUS_ICON.Special).useCnt(1).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign)
        .description('【我方角色引发[雷元素相关反应]后：】所附属角色获得1点[充能]。；[useCnt]')
        .handle((status, event) => {
            const { hidx, cmds } = event;
            cmds.getEnergy(1, { hidxs: hidx });
            return {
                triggers: ['elReaction-Electro', 'other-elReaction-Electro'],
                isAfterSkill: true,
                exec: () => status.minusUseCnt(),
            }
        }),

    114141: nightSoul({ isAccumate: false }),

    114142: (isTalent: boolean = false) => status('动能标示').combatStatus().icon('#')
        .useCnt(2 + +isTalent).type(STATUS_TYPE.AddDamage)
        .description('【我方角色造成伤害时：】使该次伤害+2。如果【hro】处于【sts114141】，则不消耗[可用次数]，改为消耗【hro】1点「夜魂值」。；[useCnt]')
        .handle((status, event) => {
            const { skill, heros, cmds } = event;
            if (!skill?.isHeroSkill) return;
            const hero = heros.get(status.id);
            if (hero?.heroStatus.has(114141)) cmds.consumeNightSoul(hero.hidx);
            return { triggers: 'dmg', addDmgCdt: 2, isAddTask: false, exec: () => { cmds.isEmpty && status.minusUseCnt() } }
        }),

    114151: nightSoul({ isAccumate: false }),

    114152: () => status('极限驱动').heroStatus().useCnt(1).type(STATUS_TYPE.Usage).icon('#')
        .description('【〖hro〗切换为「出战角色」后：】[准备技能]：【rsk14155】。；[useCnt]')
        .handle(status => ({ triggers: 'switch-to', status: 114153, exec: () => status.minusUseCnt() })),

    114153: () => readySkillStatus('闪烈降临·大火山崩落', 14155).icon('ski,2'),

    114154: () => status('突驰烈进').heroStatus().icon('ski,1')
        .useCnt(1).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign)
        .description('我方下次行动前，将所附属角色切换为出战角色。')
        .handle((status, { cmds, hidx }) => (cmds.switchTo(hidx), { triggers: 'action-start', exec: () => status.dispose() })),

    114161: () => status('超音灵眼').combatStatus().useCnt(1).type(STATUS_TYPE.Barrier).summonId()
        .description('【我方出战角色受到伤害时：】抵消1点伤害，然后[可用次数]-1。（每回合1次）').perCnt(-2)
        .handle((status, event) => {
            const { restDmg, summons } = event;
            if (restDmg < 0 || status.perCnt == -1) return;
            return {
                triggers: 'reduce-dmg',
                restDmg: restDmg - 1,
                exec: () => {
                    status.addPerCnt();
                    summons.get(status.summonId)?.minusUseCnt();
                }
            }
        }),

    114162: () => status('宿灵球').combatStatus().icon(STATUS_ICON.Special).useCnt(1).type(STATUS_TYPE.Attack, STATUS_TYPE.Sign)
        .description('【行动阶段开始时：】造成1点[雷元素伤害]。；[useCnt]')
        .handle(status => ({
            damage: 1,
            element: DAMAGE_TYPE.Electro,
            triggers: 'phase-start',
            exec: () => status.minusUseCnt(),
        })),

    114163: nightSoul({ isAccumate: false }),

    114181: () => status('幽焰显迹').heroStatus().roundCnt(1).type(STATUS_TYPE.Enchant, STATUS_TYPE.AddDamage).icon('ski,1')
        .description('本回合所附属角色造成的[物理伤害]变为[雷元素伤害]，并且「普通攻击」造成的伤害+1。；[roundCnt]')
        .handle(() => ({ attachEl: ELEMENT_TYPE.Electro, addDmgType1: 1 })),

    114182: () => readySkillStatus('雷霆交响', 14185).icon('#'),

    115031: (isTalent: boolean = false) => status('风域').combatStatus().icon(STATUS_ICON.Special)
        .useCnt(2).type(STATUS_TYPE.Usage).talent(isTalent)
        .description(`【我方执行「切换角色」行动时：】少花费1个元素骰。${isTalent ? '触发该效果后，使本回合中我方角色下次「普通攻击」少花费1个[无色元素骰]。' : ''}；[useCnt]`)
        .handle((status, event) => {
            const { switchHeroDiceCnt, cmds } = event;
            if (switchHeroDiceCnt == 0) return;
            if (status.isTalent) cmds.getStatus(115033);
            return {
                minusDiceHero: 1,
                isAddTask: false,
                triggers: 'minus-switch',
                exec: () => status.minusUseCnt(),
            }
        }),

    115033: () => status('协鸣之风').combatStatus().icon(STATUS_ICON.Special).roundCnt(1)
        .type(STATUS_TYPE.Round, STATUS_TYPE.Usage, STATUS_TYPE.Sign)
        .description('本回合中，我方角色下次「普通攻击」少花费1个[无色元素骰]。')
        .handle((status, event) => ({
            triggers: isCdt(event.isMinusDiceSkill, 'skilltype1'),
            minusDiceSkill: { skilltype1: [0, 1, 0] },
            exec: () => status.dispose(),
        })),

    115041: () => status('夜叉傩面').heroStatus().icon('ski,2').roundCnt(2).perCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage, STATUS_TYPE.Enchant)
        .description('所附属角色造成的[物理伤害]变为[风元素伤害]，且角色造成的[风元素伤害]+1。；【所附属角色进行[下落攻击]时：】伤害额外+2。；【所附属角色为出战角色，我方执行「切换角色」行动时：】少花费1个元素骰。（每回合1次）；[roundCnt]')
        .handle((status, event) => {
            const { isFallAtk, switchHeroDiceCnt, trigger } = event;
            const triggers: Trigger[] = ['Anemo-dmg'];
            if (switchHeroDiceCnt > 0 && status.perCnt > 0) triggers.push('minus-switch-from');
            return {
                addDmg: 1,
                addDmgCdt: isCdt(isFallAtk, 2),
                minusDiceHero: 1,
                triggers,
                attachEl: ELEMENT_TYPE.Anemo,
                exec: () => { trigger == 'minus-switch-from' && status.minusPerCnt() },
            }
        }),

    115042: () => status('降魔·忿怒显相').heroStatus().icon(STATUS_ICON.Buff).useCnt(2).type(STATUS_TYPE.Round, STATUS_TYPE.Usage)
        .description('【所附属角色使用〖ski,1〗时：】少花费1个[风元素骰]。；[useCnt]；【所附属角色不再附属〖sts115041〗时：】移除此效果。')
        .handle((status, event) => {
            const { isMinusDiceSkill, source, trigger } = event;
            const triggers: Trigger[] = [];
            if (isMinusDiceSkill) triggers.push('skilltype2');
            if (source == 115041) triggers.push('status-destroy');
            return {
                triggers,
                minusDiceSkill: { skilltype2: [1, 0, 0], elDice: ELEMENT_TYPE.Anemo },
                exec: () => {
                    if (trigger == 'status-destroy') status.dispose();
                    else if (trigger == 'skilltype2') status.minusUseCnt();
                }
            }
        }),

    115051: (swirlEl: PureElementType = ELEMENT_TYPE.Anemo) =>
        status('乱岚拨止' + `${swirlEl != ELEMENT_TYPE.Anemo ? `·${ELEMENT_NAME[swirlEl][0]}` : ''}`)
            .id(115051 + (swirlEl == ELEMENT_TYPE.Anemo ? 0 : 1 + ELEMENT_CODE[swirlEl]))
            .heroStatus().icon('#').useCnt(1).iconBg(STATUS_BG_COLOR[swirlEl]).perCnt(1).perCnt(0, 'v4.8.0')
            .type(STATUS_TYPE.AddDamage, STATUS_TYPE.Sign, STATUS_TYPE.ConditionalEnchant)
            .type(ver => ver.gte('v4.8.0') || ver.isOffline, STATUS_TYPE.Usage, STATUS_TYPE.ReadySkill)
            .description(`【我方下次通过「切换角色」行动切换到所附属角色时：】将此次切换视为「[快速行动]」而非「[战斗行动]」。；如果所附属角色为「出战角色」，则所附属角色将在下次行动时直接使用「普通攻击」\\；本次「普通攻击」造成的[物理伤害]变为[${ELEMENT_NAME[swirlEl]}伤害]，结算后移除此效果。`)
            .description(`【所附属角色进行[下落攻击]时：】造成的[物理伤害]变为[${ELEMENT_NAME[swirlEl]}伤害]，且伤害+1。；【角色使用技能后：】移除此效果。`, 'v4.8.0')
            .handle((status, event, ver) => {
                const { isFallAtk, isQuickAction: iqa, trigger, heros, cmds } = event;
                if (ver.lt('v4.8.0') && !ver.isOffline) {
                    return {
                        addDmgCdt: isCdt(isFallAtk, 1),
                        triggers: 'skilltype1',
                        attachEl: isCdt(isFallAtk, swirlEl),
                        exec: () => status.minusUseCnt(),
                    }
                }
                const isQuickAction = trigger == 'minus-switch-to' && !iqa && status.perCnt > 0;
                return {
                    triggers: ['minus-switch-to', 'useReadySkill', 'skilltype1'],
                    isQuickAction,
                    attachEl: swirlEl,
                    exec: () => {
                        if (trigger == 'useReadySkill' && heros.get(status.id)?.isFront) return cmds.useSkill({ skillType: SKILL_TYPE.Normal });
                        else if (trigger == 'skilltype1' && status.useCnt > 0) status.minusUseCnt();
                        if (isQuickAction) status.minusPerCnt();
                    },
                }
            }),

    115057: () => hero1505sts(ELEMENT_TYPE.Cryo),

    115058: () => hero1505sts(ELEMENT_TYPE.Hydro),

    115059: () => hero1505sts(ELEMENT_TYPE.Pyro),

    115050: () => hero1505sts(ELEMENT_TYPE.Electro),

    115061: () => status('优风倾姿').heroStatus().icon(STATUS_ICON.AtkUp).useCnt(2).type(STATUS_TYPE.AddDamage)
        .description('【所附属角色进行「普通攻击」时：】造成的伤害+2\\；如果敌方存在后台角色，则此技能改为对下一个敌方后台角色造成伤害。；[useCnt]')
        .handle((status, event) => ({
            addDmgType1: 2,
            triggers: 'skilltype1',
            atkOffset: isCdt(event.skill?.type == SKILL_TYPE.Normal, 1),
            exec: () => status.minusUseCnt(),
        })),

    115062: () => status('倾落').heroStatus().icon(STATUS_ICON.AtkSelf).useCnt(1).type(STATUS_TYPE.Attack, STATUS_TYPE.Usage)
        .description('下次从该角色执行「切换角色」行动时少花费1个元素骰，并且造成1点[风元素伤害]。；[useCnt]')
        .handle((status, event) => ({
            triggers: ['minus-switch-from', 'switch-from'],
            damage: isCdt(event.trigger == 'switch-from', 1),
            element: DAMAGE_TYPE.Anemo,
            minusDiceHero: 1,
            exec: () => event.trigger == 'switch-from' && status.minusUseCnt(),
        })),

    115071: (swirlEl: PureElementType) => readySkillStatus('风风轮', 15074).variables('element', ELEMENT_CODE[swirlEl])
        .handle(status => ({
            triggers: ['switch-from', 'useReadySkill'],
            skill: 15074 + (status.variables.element % 5),
            exec: () => status.minusUseCnt(),
        })),

    115081: () => status('攻袭余威').heroStatus().icon(STATUS_ICON.Debuff).useCnt(1).roundCnt(1)
        .type(STATUS_TYPE.Attack, STATUS_TYPE.Round)
        .description('【结束阶段：】如果角色生命值至少为6，则受到2点[穿透伤害]。；[roundCnt]')
        .handle((status, event) => {
            const { hero: { hp }, hidx } = event;
            if (hp < 6) return;
            return {
                triggers: 'phase-end',
                pdmg: 2,
                hidxs: hidx,
                isSelf: true,
                exec: () => status.minusUseCnt(),
            }
        }),

    115083: () => status('惊奇猫猫盒的嘲讽').combatStatus().useCnt(1).type(STATUS_TYPE.Barrier).summonId(115082)
        .description('【我方出战角色受到伤害时：】抵消1点伤害。（每回合1次）'),

    115091: () => status('疾风示现').heroStatus().icon(STATUS_ICON.Enchant).useCnt(1).type(STATUS_TYPE.Usage, STATUS_TYPE.ConditionalEnchant)
        .description('【所附属角色进行[重击]时：】少花费1个[无色元素骰]，造成的[物理伤害]变为[风元素伤害]，并且使目标角色附属【sts115092】；[useCnt]')
        .handle((status, event) => {
            const { isChargedAtk, cmds } = event;
            if (!isChargedAtk) return;
            cmds.getStatus(115092, { isOppo: true });
            return {
                triggers: 'skilltype1',
                minusDiceSkill: { skilltype1: [0, 1, 0] },
                attachEl: ELEMENT_TYPE.Anemo,
                exec: () => status.minusUseCnt(),
            }
        }),

    115092: () => status('风压坍陷').heroStatus().icon('ski,1').useCnt(1)
        .type(STATUS_TYPE.Round).iconBg(DEBUFF_BG_COLOR)
        .description('【结束阶段：】将附属角色切换为「出战角色」。；[useCnt]；（同一方场上最多存在一个此状态）')
        .handle((status, event) => ({
            triggers: 'phase-end',
            onlyOne: true,
            isAddTask: true,
            exec: () => {
                status.minusUseCnt();
                const { hidx, cmds } = event;
                cmds.switchTo(hidx);
            }
        })),

    115101: () => status('步天梯').combatStatus().icon(STATUS_ICON.Special).useCnt(1).maxCnt(2).type(STATUS_TYPE.Usage)
        .description('【我方执行「切换角色」行动时：】少花费1个元素骰。；[useCnt]')
        .handle((status, event) => {
            if (event.switchHeroDiceCnt == 0) return;
            return { minusDiceHero: 1, triggers: 'minus-switch', exec: () => status.minusUseCnt() }
        }),

    115103: () => status('踏风腾跃').heroStatus().icon('ski,2').useCnt(1)
        .type(STATUS_TYPE.Attack, STATUS_TYPE.Usage, STATUS_TYPE.AddDamage)
        .description('角色进行「普通攻击」时：此技能视为[下落攻击]，并且伤害+1。技能结算后，造成1点[风元素伤害]。；[useCnt]')
        .handle((status, event) => {
            const { skill, trigger } = event;
            return {
                triggers: ['after-skilltype1', 'skilltype1'],
                addDmgCdt: 1,
                element: DAMAGE_TYPE.Anemo,
                isFallAtk: skill?.type == SKILL_TYPE.Normal,
                damage: isCdt(trigger == 'after-skilltype1', 1),
                exec: () => trigger == 'after-skilltype1' && status.minusUseCnt(),
            }
        }),

    115104: () => status('闲云冲击波').heroStatus().icon(STATUS_ICON.AtkSelf).useCnt(1).maxCnt(2).type(STATUS_TYPE.Attack)
        .description('【我方切换到所附属角色后：】造成1点[风元素伤害]。；[useCnt]')
        .handle(status => ({
            triggers: 'switch-to',
            damage: 1,
            element: DAMAGE_TYPE.Anemo,
            exec: () => status.minusUseCnt(),
        })),

    115111: nightSoul(),

    115118: () => status('掩护的心意').combatStatus().useCnt(2).icon(STATUS_ICON.Special).type(STATUS_TYPE.Usage)
        .description('【我方「切换角色」时：】抓1张牌。；[useCnt]')
        .handle((status, event) => ({
            triggers: 'switch-from',
            isAddTask: true,
            exec: () => {
                status.minusUseCnt();
                event.cmds.getCard(1);
            }
        })),

    115121: (cnt: number = 1) => shieldCombatStatus('凤缕护盾', cnt, MAX_USE_COUNT).icon('#')
        .description(`为我方出战角色提供1点[护盾]。（可叠加，没有上限）`),

    115130: () => status('聚风真眼').descriptionOnly('【所在阵营选择行动前：】对所附属角色造成1点对应元素伤害，可用次数1。'),

    115131: () => readySkillStatus('在罪之先', 15135, 0, event => {
        const { hero, trigger } = event;
        const sts = hero.heroStatus.get(115132);
        if (!sts || sts.perCnt != -2) return;
        if (sts.useCnt == 0) sts.dispose();
        if (trigger == 'switch-from') sts.setPerCnt(-1);
    }),

    115132: () => status('变格').heroStatus().useCnt(1).maxCnt(MAX_USE_COUNT)
        .type(STATUS_TYPE.AddDamage, STATUS_TYPE.Usage).icon('#')
        .description('如果此状态有2层，则消耗2层此状态，并且本角色下次【ski,1】将视为快速行动，并且此次【rsk15135】伤害+1。（可叠加，没有上限）')
        .handle((status, event) => {
            if (status.useCnt < 2 || event.source != 115131) return;
            return { triggers: 'ready-skill', exec: () => status.minusUseCnt(2) }
        }),

    115133: () => hero1513sts(ELEMENT_TYPE.Cryo),

    115134: () => hero1513sts(ELEMENT_TYPE.Hydro),

    115135: () => hero1513sts(ELEMENT_TYPE.Pyro),

    115136: () => hero1513sts(ELEMENT_TYPE.Electro),

    115141: () => status('梦浮').heroStatus().icon('ski,1').useCnt(1).type(STATUS_TYPE.Attack)
        .description('【我方宣布结束时：】将所附属角色切换为出战角色，并造成1点[风元素伤害]。；[useCnt]')
        .handle((status, event) => {
            const { cmds, hidx, hero } = event;
            if (!hero.isFront) cmds.switchTo(hidx);
            cmds.attack(1, DAMAGE_TYPE.Anemo);
            return { triggers: 'end-phase', exec: () => status.minusUseCnt() }
        }),

    115150: () => status('镇静标记').descriptionOnly('【所在阵营选择行动前：】对所附属角色造成2点对应元素伤害，可用次数1。'),

    115151: nightSoul(),

    115153: () => hero1515sts(ELEMENT_TYPE.Cryo),

    115154: () => hero1515sts(ELEMENT_TYPE.Hydro),

    115155: () => hero1515sts(ELEMENT_TYPE.Pyro),

    115156: () => hero1515sts(ELEMENT_TYPE.Electro),

    115166: () => status('猫型家用互助协调器').combatStatus().useCnt(2).type(STATUS_TYPE.Attack).icon('ski,2')
        .description('【结束阶段：】造成1点等于我方出战角色元素属性的元素伤害（如果是草、岩元素角色，则造成[风元素伤害]），治疗我方受伤最多的角色2点。；[useCnt]')
        .handle((status, event) => {
            let { hero: { element }, cmds } = event;
            if (element == ELEMENT_TYPE.Dendro || element == ELEMENT_TYPE.Geo) element = ELEMENT_TYPE.Anemo;
            cmds.attack(1, element).heal(2, { target: CMD_MODE.MaxHurt });
            return { triggers: 'phase-end', exec: () => status.minusUseCnt() }
        }),

    115171: () => status('狂飙突进').heroStatus().roundCnt(2).type(STATUS_TYPE.Attack).icon('#')
        .description('【所附属角色使用「普通攻击」后：】造成1点[风元素伤害]。；[roundCnt]；【所附属角色累计使用「普通攻击」2次后：】生成【crd115172】。')
        .handle((status, event) => ({
            triggers: 'after-skilltype1',
            damage: 1,
            element: DAMAGE_TYPE.Anemo,
            exec: () => {
                if ((status.minusUseCnt(1, true) + 1) % 2 == 0) {
                    event.cmds.getCard(1, { card: 115172 });
                }
            }
        })),

    115175: () => status('四风将起（生效中）').heroStatus().type(STATUS_TYPE.Usage).icon('#')
        .description('回合开始时，移除我方1个骰子，切换至【hro】，并[准备技能]：【rsk15174】。')
        .handle((status, event) => {
            const { cmds, hero } = event;
            cmds.consumeDice(1).switchTo(hero.hidx).getStatus(115177);
            return { triggers: 'phase-start', exec: () => status.dispose() }
        }),

    115176: () => status('苍噬（生效中）').heroStatus().type(STATUS_TYPE.Usage).icon('#')
        .description('回合开始时，移除我方1个骰子，切换至【hro】，根据我方角色附属对应的元素附魔，并[准备技能]：2次【rsk15175】。')
        .handle((status, event) => {
            const { cmds, hero, heros } = event;
            const statuses = [115178];
            const elements = [ELEMENT_TYPE.Pyro, ELEMENT_TYPE.Hydro, ELEMENT_TYPE.Electro, ELEMENT_TYPE.Cryo];
            const elIdx = elements.findIndex(el => heros.some(h => h.element == el));
            if (elIdx > -1) statuses.unshift([175, 174, 176, 173][elIdx]);
            cmds.consumeDice(1).switchTo(hero.hidx).getStatus(statuses);
            return { triggers: 'phase-start', exec: () => status.dispose() }
        }),


    115177: () => readySkillStatus('四风将起·准备中', 15174).icon('ski,1'),

    115178: () => readySkillStatus('苍噬·准备中', 15175).icon('#').useCnt(2)
        .description('本角色将在下次行动时，直接使用技能：【rsk15175】，触发2次。')
        .handle((status, event) => {
            const { cmds, trigger } = event;
            if (trigger == 'useReadySkill') cmds.useSkill({ skillId: 15175 });
            return {
                triggers: ['switch-from', 'useReadySkill'],
                exec: () => status.minusUseCnt(),
            }
        }),

    115179: () => status('我即朔风（生效中）').combatStatus().icon('ski,2').type(STATUS_TYPE.Attack)
        .description('【我方角色使用技能后：】造成2点[风元素伤害]。')
        .handle(status => ({
            triggers: 'after-skill',
            damage: 2,
            element: DAMAGE_TYPE.Anemo,
            exec: () => status.dispose(),
        })),

    116011: () => status('璇玑屏').combatStatus().useCnt(2).type(STATUS_TYPE.Barrier, STATUS_TYPE.AddDamage)
        .description('【我方出战角色受到至少为2的伤害时：】抵消1点伤害。；[useCnt]')
        .handle((status, event) => {
            const { restDmg, talent } = event;
            if (restDmg >= 0) {
                if (restDmg < 2) return;
                return { restDmg: restDmg - 1, exec: () => status.minusUseCnt() }
            }
            if (!talent) return;
            return { triggers: 'Geo-dmg', addDmgCdt: 1 }
        }),

    116021: () => status('护体岩铠').combatStatus().useCnt(2).type(STATUS_TYPE.Shield)
        .description('为我方出战角色提供2点[护盾]。此[护盾]耗尽前，我方受到的[物理伤害]减半。（向上取整）')
        .handle((_, event) => {
            const { restDmg, dmgElement } = event;
            if (restDmg < 2 || dmgElement != DAMAGE_TYPE.Physical) return;
            return { restDmg: Math.ceil(restDmg / 2) }
        }),

    116022: () => status('大扫除').heroStatus().icon('ski,2').roundCnt(2).perCnt(1).type(STATUS_TYPE.AddDamage, STATUS_TYPE.Enchant)
        .description('【角色使用「普通攻击」时：】少花费1个[岩元素骰]。（每回合1次）；角色「普通攻击」造成的伤害+2，造成的[物理伤害]变为[岩元素伤害]。；[roundCnt]')
        .handle((status, event) => ({
            addDmgType1: 2,
            minusDiceSkill: isCdt(status.perCnt > 0, { skilltype1: [1, 0, 0], elDice: ELEMENT_TYPE.Geo }),
            triggers: 'skilltype1',
            attachEl: ELEMENT_TYPE.Geo,
            exec: () => status.perCnt > 0 && event.isMinusDiceSkill && status.minusPerCnt(),
        })),

    116032: () => shieldCombatStatus('玉璋护盾'),

    116033: () => status('石化').heroStatus().icon('ski,3').roundCnt(1).iconBg(DEBUFF_BG_COLOR)
        .type(STATUS_TYPE.Round, STATUS_TYPE.Sign, STATUS_TYPE.NonAction)
        .description('【角色无法使用技能。】（持续到回合结束）'),

    116042: () => status('瑰银').combatStatus().icon('ski,1').useCnt(2).type(STATUS_TYPE.Attack)
        .description('【我方角色进行[下落攻击]后：】对所有敌方后台角色造成1点[穿透伤害]。；[useCnt]')
        .handle(status => ({ triggers: 'fallatk', pdmg: 1, exec: () => status.minusUseCnt() })),

    116051: () => status('阿丑').combatStatus().useCnt(1).type(STATUS_TYPE.Barrier).summonId()
        .description('【我方出战角色受到伤害时：】抵消1点伤害。；[useCnt]'),

    116053: () => status('怒目鬼王').heroStatus().icon('ski,2').roundCnt(2).perCnt(1).type(STATUS_TYPE.AddDamage, STATUS_TYPE.Enchant)
        .description('所附属角色「普通攻击」造成的伤害+1，造成的[物理伤害]变为[岩元素伤害]。；[roundCnt]；【所附属角色「普通攻击」后：】为其附属【sts116054】。（每回合1次）')
        .description('所附属角色「普通攻击」造成的伤害+2，造成的[物理伤害]变为[岩元素伤害]。；[roundCnt]；【所附属角色「普通攻击」后：】为其附属【sts116054】。（每回合1次）', 'v4.2.0')
        .handle((status, { cmds }, ver) => ({
            addDmgType1: isCdt(ver.lt('v4.2.0') && !ver.isOffline, 2, 1),
            attachEl: ELEMENT_TYPE.Geo,
            triggers: 'skilltype1',
            exec: () => {
                if (status.perCnt <= 0) return;
                status.minusPerCnt();
                cmds.getStatus(116054);
            }
        })),

    116054: () => status('乱神之怪力').heroStatus().icon(STATUS_ICON.ElementAtkUp).useCnt(1).maxCnt(3).type(STATUS_TYPE.AddDamage)
        .description('【所附属角色进行[重击]时：】造成的伤害+1。如果[可用次数]至少为2，则还会使本技能少花费1个[无色元素骰]。；[useCnt]')
        .handle((status, event) => {
            if (!event.isChargedAtk) return;
            return {
                addDmgCdt: 1,
                minusDiceSkill: isCdt(status.useCnt >= 2, { skilltype1: [0, 1, 0] }),
                triggers: 'skilltype1',
                exec: () => status.minusUseCnt(),
            }
        }),

    116061: () => status('大将旗指物').combatStatus().icon('ski,1').roundCnt(2).maxCnt(3)
        .type(STATUS_TYPE.Round, STATUS_TYPE.AddDamage)
        .description('我方角色造成的[岩元素伤害]+1。；[roundCnt]')
        .handle((_, event) => {
            if (!event.skill?.isHeroSkill) return;
            return { triggers: 'Geo-dmg', addDmgCdt: 1 }
        }),

    116071: () => readySkillShieldStatus('旋云护盾'),

    116072: () => readySkillStatus('长枪开相', 16074, 116071),

    116073: (useCnt: number = 1) => status('飞云旗阵').combatStatus().icon('ski,1').useCnt(useCnt).maxCnt(4)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage)
        .description('我方角色进行「普通攻击」时：如果我方手牌数量不多于1，则此技能少花费1个元素骰。；[useCnt]')
        .description('我方角色进行「普通攻击」时：造成的伤害+1。；如果我方手牌数量不多于1，则此技能少花费1个元素骰。；[useCnt]', 'v4.8.0')
        .handle((status, event, ver) => {
            const { hcardsCnt, talent, isMinusDiceSkill } = event;
            const isTriggered = (ver.lt('v4.8.0') && !ver.isOffline) || isMinusDiceSkill;
            return {
                triggers: isCdt(isTriggered, 'skilltype1'),
                minusDiceSkill: isCdt(hcardsCnt <= 1, { skilltype1: [0, 0, 1] }),
                addDmgType1: isCdt((ver.lt('v4.8.0') && !ver.isOffline), 1),
                addDmgCdt: isCdt(hcardsCnt == 0 && talent && isTriggered, 2),
                exec: () => status.minusUseCnt(),
            }
        }),

    116084: () => enchantStatus(ELEMENT_TYPE.Geo).roundCnt(2),

    116098: () => status('岩元素附魔').heroStatus().type(STATUS_TYPE.Enchant, STATUS_TYPE.Sign).icon(STATUS_ICON.Enchant).summonId(116091)
        .description('所附属角色「普通攻击」造成的伤害+1，造成的[物理伤害]变为[岩元素伤害]。')
        .handle(() => ({ addDmgType1: 1, attachEl: ELEMENT_TYPE.Geo })),

    116101: () => status('超级钻钻领域').combatStatus().useCnt(3).type(STATUS_TYPE.AddDamage).icon('ski,2')
        .description('【此牌在场时：】我方【crd116102】造成的[岩元素伤害]+1，造成的[穿透伤害]+1。；[useCnt]')
        .handle((status, event) => {
            const { skill, isSummon } = event;
            if (skill?.id != getVehicleIdByCid(116102) && isSummon != 116103) return;
            return { triggers: 'Geo-dmg', addDmgCdt: 1, exec: () => status.minusUseCnt() }
        }),

    116104: nightSoul(),

    116111: nightSoul(),

    116113: (useCnt: number = 1) => hero1611sts(ELEMENT_TYPE.Geo).useCnt(useCnt),

    116114: (useCnt: number = 1) => hero1611sts(ELEMENT_TYPE.Hydro).useCnt(useCnt),

    116115: (useCnt: number = 1) => hero1611sts(ELEMENT_TYPE.Pyro).useCnt(useCnt),

    116116: (useCnt: number = 1) => hero1611sts(ELEMENT_TYPE.Cryo).useCnt(useCnt),

    116117: (useCnt: number = 1) => hero1611sts(ELEMENT_TYPE.Electro).useCnt(useCnt),

    116122: (cnt: number = 1) => status('夜莺之歌').combatStatus().icon('ski,1')
        .type(STATUS_TYPE.AddDamage, STATUS_TYPE.Usage).useCnt(cnt).maxCnt(MAX_USE_COUNT)
        .description('敌方受到的[岩元素伤害]+1。；[useCnt]；我方「召唤物」入场时，此牌[可用次数]+1。')
        .handle((status, event) => {
            const { trigger } = event;
            if (trigger == 'summon-generate') return { triggers: trigger, isAddTask: true, exec: () => status.addUseCnt() }
            return { triggers: 'Geo-getdmg-oppo', addDmgCdt: 1, isTrigger: true, exec: () => status.minusUseCnt() }
        }),

    116131: () => status('「月转时隙」').heroStatus().icon('ski,1').roundCnt(1).perCnt(2).type(STATUS_TYPE.Enchant, STATUS_TYPE.Usage)
        .description('所附属角色造成的[物理伤害]变为[岩元素伤害]。；【所附属角色使用普通攻击时：】少花费1个[岩元素骰]。（每回合2次）；【所附属角色使用普通攻击后：】若手牌中没有【crd116132】，则将1张【crd116132】加入手牌。（每回合2次）；[roundCnt]')
        .handle((status, event) => ({
            triggers: isCdt(status.perCnt > 0, 'skilltype1'),
            attachEl: ELEMENT_TYPE.Geo,
            minusDiceSkill: isCdt(status.perCnt > 0, { skilltype1: [1, 0, 0], elDice: ELEMENT_TYPE.Geo }),
            exec: () => {
                const { isMinusDiceSkill, hcards, cmds } = event;
                const has116132 = !!hcards.find(c => c.id == 116132);
                if (!isMinusDiceSkill && !has116132) return;
                if (!has116132) cmds.getCard(1, { card: 116132 });
                status.minusPerCnt();
            }
        })),

    117012: () => status('新叶').combatStatus().icon(STATUS_ICON.AtkSelf).useCnt(1).roundCnt(1).type(STATUS_TYPE.Attack)
        .description('【我方角色的技能引发[草元素相关反应]后：】造成1点[草元素伤害]。（每回合1次）；[roundCnt]')
        .handle((status, event) => {
            if (!event.skill?.isHeroSkill) return;
            return {
                damage: 1,
                element: DAMAGE_TYPE.Dendro,
                triggers: ['elReaction-Dendro', 'other-elReaction-Dendro'],
                isAfterSkill: true,
                exec: () => status.minusUseCnt(),
            }
        }),

    117021: () => status('通塞识').heroStatus().icon(STATUS_ICON.Enchant).useCnt(3)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.ConditionalEnchant)
        .description('【所附属角色进行[重击]时：】造成的[物理伤害]变为[草元素伤害]，并且会在技能结算后召唤【smn117022】。；[useCnt]')
        .handle((status, event) => {
            if (!event.isChargedAtk) return;
            return {
                summon: 117022,
                triggers: 'skilltype1',
                attachEl: ELEMENT_TYPE.Dendro,
                isAddTask: false,
                exec: () => status.minusUseCnt(),
            }
        }),

    117031: () => status('蕴种印').heroStatus().useCnt(2).type(STATUS_TYPE.Attack).icon('#')
        .description('【任意具有蕴种印的所在阵营角色受到元素反应伤害后：】对所有附属角色造成1点[穿透伤害]。；[useCnt]')
        .handle((status, event) => {
            const { eheros, hidx, eCombatStatus, sourceHidx, hasDmg, trigger } = event;
            if (trigger == 'get-elReaction' && !hasDmg || trigger == 'trigger' && hidx == sourceHidx) return;
            const hasPyro = trigger == 'get-elReaction' && !!eheros.get(status.id)?.talentSlot &&
                eCombatStatus.has(117032) && eheros.some(h => h.element == ELEMENT_TYPE.Pyro);
            return {
                damage: isCdt(hasPyro, 1),
                element: DAMAGE_TYPE.Dendro,
                pdmg: isCdt(!hasPyro, 1),
                isSelf: true,
                hidxs: hidx,
                isTrigger: trigger == 'get-elReaction',
                triggers: ['get-elReaction', 'trigger'],
                exec: () => status.minusUseCnt(),
            }
        }),

    117032: (isTalent: boolean = false, hasHydro: boolean = false) => status('摩耶之殿').combatStatus().icon('ski,3')
        .type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage).roundCnt(2).roundCnt(3, isTalent && hasHydro).talent(isTalent)
        .description('【我方引发元素反应时：】伤害额外+1。；[roundCnt]')
        .handle((status, event) => {
            const { trigger, heros, eheros } = event;
            return {
                triggers: ['elReaction', 'other-elReaction', 'enter'],
                addDmgCdt: 1,
                exec: () => {
                    if (!status.isTalent || heros.every(h => h.element != ELEMENT_TYPE.Electro) || trigger != 'enter') return;
                    eheros.forEach(h => h.heroStatus.get(117031)?.addUseCnt());
                }
            }
        }),

    117043: () => status('桂子仙机').combatStatus().icon('ski,2').useCnt(3).type(STATUS_TYPE.Attack)
        .description('【我方切换角色后：】造成1点[草元素伤害]，治疗我方出战角色1点。；[useCnt]')
        .handle(status => ({
            damage: 1,
            element: DAMAGE_TYPE.Dendro,
            heal: 1,
            triggers: 'switch-from',
            exec: () => status.minusUseCnt(),
        })),

    117052: () => status('脉摄宣明').combatStatus().icon('ski,2').useCnt(2).type(STATUS_TYPE.Usage)
        .description('【行动阶段开始时：】生成【sts117053】。；[useCnt]')
        .handle((status, event) => ({
            triggers: 'phase-start',
            isAddTask: true,
            exec: () => {
                status.minusUseCnt();
                event.cmds.getStatus(117053);
            },
        })),

    117053: () => status('无欲气护盾').combatStatus().useCnt(1).type(STATUS_TYPE.Attack, STATUS_TYPE.Shield)
        .description('提供1点[护盾]，保护我方出战角色。；【此效果被移除，或被重复生成时：】造成1点[草元素伤害]，治疗我方出战角色1点。')
        .handle((_, event) => {
            const { combatStatus, talent, cmds, trigger } = event;
            const triggers: Trigger[] = ['skilltype3', 'destroy'];
            if (combatStatus.has(117052)) triggers.push('phase-start');
            const res = triggers.includes(trigger) ? { damage: 1, heal: 1 } : {};
            return {
                ...res,
                element: DAMAGE_TYPE.Dendro,
                triggers,
                exec: () => { talent && cmds.getDice(1, { mode: CMD_MODE.FrontHero }) },
            }
        }),

    117061: (rcnt: number = 2) => status('琢光镜').heroStatus().icon('ski,2').roundCnt(rcnt).maxCnt(3)
        .type(STATUS_TYPE.Attack, STATUS_TYPE.Usage, STATUS_TYPE.Enchant)
        .description('角色造成的[物理伤害]变为[草元素伤害]。；【角色「普通攻击」后：】造成1点[草元素伤害]。如果此技能为[重击]，则使此状态的[持续回合]+1。；[roundCnt]')
        .handle((status, event) => ({
            attachEl: ELEMENT_TYPE.Dendro,
            triggers: ['skilltype1', 'after-skilltype1'],
            damage: isCdt(event.trigger == 'after-skilltype1', 1),
            element: DAMAGE_TYPE.Dendro,
            exec: () => { event.isChargedAtk && event.trigger == 'skilltype1' && status.addRoundCnt(1) }
        })),

    117071: () => status('猫箱急件').combatStatus().icon('ski,1').useCnt(1).maxCnt(2).type(STATUS_TYPE.Attack)
        .description('【〖hro〗为出战角色时，我方切换角色后：】造成2点[草元素伤害]，抓1张牌。；[useCnt]')
        .description('【〖hro〗为出战角色时，我方切换角色后：】造成1点[草元素伤害]，抓1张牌。；[useCnt]', 'v6.6.0', 'v3')
        .handle((status, event, ver) => {
            const { heros, cmds } = event;
            if (!heros.get(status.id)?.isFront) return;
            return {
                damage: ver.lt('v6.6.0') ? 1 : 2,
                element: DAMAGE_TYPE.Dendro,
                triggers: 'switch-from',
                exec: () => {
                    status.minusUseCnt();
                    cmds.getCard(1);
                },
            }
        }),

    117072: (cnt: number = 1) => shieldCombatStatus('安全运输护盾', cnt, MAX_USE_COUNT)
        .useCnt(2, ['v6.6.0', 'v5']).maxCnt(0, 'v6.6.0', 'v5')
        .description(`为我方出战角色提供1点[护盾]。（可叠加，没有上限）`)
        .description(`为我方出战角色提供2点[护盾]。`, 'v6.6.0', 'v5'),

    117073: () => status('猫草豆蔻').combatStatus().icon('ski,2').useCnt(2)
        .type(STATUS_TYPE.Attack, STATUS_TYPE.Usage).iconBg(DEBUFF_BG_COLOR)
        .description('【所在阵营打出2张行动牌后：】对所在阵营的出战角色造成1点[草元素伤害]。〔（当前已打出{pct}张）〕；[useCnt]')
        .handle(status => ({
            damage: isCdt(status.perCnt <= -1, 1),
            element: DAMAGE_TYPE.Dendro,
            isSelf: true,
            triggers: 'card',
            isAddTask: true,
            exec: () => {
                if (status.perCnt == 0) {
                    status.minusPerCnt();
                } else {
                    status.minusUseCnt();
                    status.setPerCnt();
                }
            },
        })),

    117081: () => status('梅赫拉克的助力').heroStatus().icon('ski,2').roundCnt(2)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage, STATUS_TYPE.Enchant)
        .description('角色「普通攻击」造成的伤害+1，且造成的[物理伤害]变为[草元素伤害]。；【角色「普通攻击」后：】生成【sts117082】。；【[持续回合]:{roundCnt}】')
        .handle((_, { cmds }) => ({
            triggers: 'skilltype1',
            attachEl: ELEMENT_TYPE.Dendro,
            addDmgType1: 1,
            exec: () => cmds.getStatus(117082),
        })),

    117082: (useCnt: number = 1) => status('迸发扫描').combatStatus().icon('ski,1').useCnt(useCnt).maxCnt(3).type(STATUS_TYPE.Attack)
        .description('【双方选择行动前：】如果我方场上存在【sts116】或【smn112082】，则使其[可用次数]-1，并[舍弃]我方牌库顶的1张卡牌。然后，造成所[舍弃]卡牌的[当前元素骰费用]的[草元素伤害]。；[useCnt]')
        .description('【双方选择行动前：】如果我方场上存在【sts116】或【smn112082】，则使其[可用次数]-1，并[舍弃]我方牌库顶的1张卡牌。然后，造成所[舍弃]卡牌的[当前元素骰费用]+1的[草元素伤害]。；[useCnt]', 'v4.8.0')
        .variables('dmg', -1).variables('cid').handle((status, event, ver) => {
            const { summons, pile, combatStatus, talent, cmds } = event;
            if (pile.length == 0 || !combatStatus.has(116) && !summons.has(112082)) return;
            return {
                triggers: ['action-start', 'action-start-oppo'],
                isAddTask: true,
                exec: () => {
                    cmds.discard({ mode: CMD_MODE.TopPileCard });
                    if (status.variables.dmg == -1) {
                        status.variables.dmg = pile[0].currDiceCost + +(ver.lt('v4.8.0') && !ver.isOffline);
                        status.variables.cid = pile[0].id;
                    }
                    cmds.attack(status.variables.dmg, DAMAGE_TYPE.Dendro)
                        .callback(() => {
                            status.minusUseCnt();
                            const sts116 = combatStatus.get(116);
                            if (sts116) sts116.minusUseCnt();
                            else summons.get(112082)?.minusUseCnt();
                        });
                    const isPlace = talent && talent.perCnt > 0 && pile[0].hasSubtype(CARD_SUBTYPE.Place);
                    if (talent) {
                        cmds.getCard(1, { card: status.variables.cid });
                        if (isPlace) cmds.getStatus(117083).callback(() => talent.minusPerCnt());
                    }
                    status.variables.dmg = -1;
                }
            }
        }),

    117083: () => status('预算师的技艺（生效中）').combatStatus().icon(STATUS_ICON.Special).useCnt(1).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign)
        .description('我方下次【打出「场地」支援牌时：】少花费2个元素骰。')
        .handle((status, event) => {
            const { hcard, isMinusDiceCard } = event;
            if (!isMinusDiceCard || !hcard?.hasSubtype(CARD_SUBTYPE.Place)) return;
            return { triggers: 'card', minusDiceCard: 2, exec: () => status.minusUseCnt() }
        }),

    117091: () => status('钩锁链接').heroStatus().roundCnt(2).type(STATUS_TYPE.Usage, STATUS_TYPE.Round).icon('#')
        .description('【敌方受到燃烧或我方其他角色使用特技后：】附属角色获得1点「夜魂值」。；【当「夜魂值」等于2点时：】附属角色附属【sts117094】，随后消耗2点「夜魂值」。；[roundCnt]')
        .handle((status, event) => {
            const { hero: { heroStatus }, hidx, trigger, cmds } = event;
            return {
                triggers: ['other-vehicle', 'Burning-oppo', 'turn-end', 'action-start', 'action-start-oppo'],
                exec: () => {
                    const nightSoul = heroStatus.get(STATUS_TYPE.NightSoul);
                    if (!nightSoul) return;
                    if (trigger == 'turn-end') {
                        if (status.roundCnt == 1) nightSoul.dispose();
                        return;
                    }
                    if (['other-vehicle', 'Burning-oppo'].includes(trigger)) nightSoul.addUseCnt();
                    if (nightSoul.useCnt == 2 && !heroStatus.has(117094)) {
                        cmds.getStatus(117094, { hidxs: hidx }).consumeNightSoul(hidx, 2);
                    }
                }
            }
        }),

    117092: nightSoul(),

    117094: () => status('钩锁准备').heroStatus().useCnt(1).type(STATUS_TYPE.Attack, STATUS_TYPE.Sign).icon('#')
        .description('【我方选择行动前，若附属角色为出战角色：】对最近的敌方角色造成3点[草元素伤害]。；[useCnt]')
        .handle((status, event) => {
            const { hero, hidx, eheros } = event;
            if (!hero.isFront) return;
            return {
                damage: 3,
                element: DAMAGE_TYPE.Dendro,
                hidxs: eheros.getNearestHidx(hidx),
                triggers: 'action-start',
                exec: () => status.minusUseCnt(),
            }
        }),

    117104: () => status('余薰（生效中）').heroStatus().useCnt(1).type(STATUS_TYPE.Usage).icon(STATUS_ICON.Buff)
        .description('【双方角色使用技能后：】触发1次我方【smn115】的回合结束效果。')
        .handle((status, event) => {
            if (!event.summons.has(115)) return;
            event.cmds.summonTrigger({ selectSummon: 115 });
            return {
                triggers: ['skill', 'other-skill', 'skill-oppo'],
                exec: () => status.minusUseCnt(),
            }
        }),

    117111: (addDmg: number = 0) => status('霜林圣域').combatStatus().useCnt(2).type(STATUS_TYPE.Attack).icon('ski,1')
        .description(`【结束阶段：】造成${1 + addDmg}点[草元素伤害]。；[useCnt]`)
        .handle(status => ({
            triggers: 'phase-end',
            damage: 1 + addDmg,
            element: DAMAGE_TYPE.Dendro,
            exec: () => status.minusUseCnt(),
        })),

    117112: () => status('「苍色祷歌」').combatStatus().useCnt(3).type(STATUS_TYPE.AddDamage).icon('ski,2')
        .description('我方触发[月绽放]造成的伤害+1。；[useCnt]')
        .handle(status => ({ triggers: 'LunarBloom', addDmgCdt: 1, exec: () => status.minusUseCnt() })),

    117122: () => status('弈术·千夜一舞（生效中）').combatStatus().icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign)
        .description('【我方下次行动前：】赋予手牌中至多3张[当前元素骰费用]最高的【crd117121】【sts202】。')
        .handle((status, event) => ({
            triggers: 'action-start',
            exec: () => {
                event.cmds.getStatus(202, { cnt: 3, card: 117121, mode: CMD_MODE.HighHandCard });
                status.dispose();
            }
        })),

    121012: (useCnt: number = 0) => status('流萤护罩').combatStatus().useCnt(1 + Math.min(3, useCnt)).type(STATUS_TYPE.Shield)
        .description('为我方出战角色提供1点[护盾]。；【创建时：】如果我方场上存在【smn121011】，则额外提供其[可用次数]的[护盾]。（最多额外提供3点[护盾]）'),

    121013: () => shieldCombatStatus('叛逆的守护', 1, 2).from(311305),

    121021: () => status('冰封的炽炎魔女').heroStatus().icon('ski,3').useCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign, STATUS_TYPE.NonDefeat)
        .description('【行动阶段开始时：】如果所附属角色生命值不多于4，则移除此效果。；【所附属角色被击倒时：】移除此效果，使角色[免于被击倒]，并治疗该角色到1点生命值。【此效果被移除时：】所附属角色转换为[「焚尽的炽炎魔女」]形态。')
        .handle((status, event) => {
            const { hero, hidx, trigger, cmds } = event;
            const triggers: Trigger[] = ['will-killed', 'skilltype3'];
            if (hero.hp <= 4) triggers.push('phase-start');
            if (trigger == 'will-killed') cmds.revive(1, hidx);
            cmds.changePattern(hidx, 6301).callback(() => status.minusUseCnt());
            return { triggers, isAddTask: trigger != 'skilltype3' }
        }),

    121022: () => status('严寒').heroStatus().useCnt(1).type(STATUS_TYPE.Attack, STATUS_TYPE.Usage)
        .icon('cryo-dice').iconBg(DEBUFF_BG_COLOR)
        .description('【结束阶段：】对所附属角色造成1点[冰元素伤害]。；[useCnt]；所附属角色被附属【sts163011】时，移除此效果。')
        .handle((status, event) => {
            const { trigger, hero } = event;
            if (trigger == 'enter') return { triggers: 'enter', exec: () => hero.heroStatus.get(163011)?.dispose() }
            return {
                damage: 1,
                element: DAMAGE_TYPE.Cryo,
                isSelf: true,
                triggers: 'phase-end',
                exec: () => status.minusUseCnt(),
            }
        }),

    121031: () => status('四迸冰锥').heroStatus().icon(STATUS_ICON.AtkSelf).useCnt(1).type(STATUS_TYPE.Usage)
        .description('【我方角色「普通攻击」时：】对所有敌方后台角色造成1点[穿透伤害]。；[useCnt]')
        .handle(status => ({
            pdmg: 1,
            triggers: 'skilltype1',
            exec: () => status.minusUseCnt(),
        })),

    121034: () => status('冰晶核心').heroStatus().icon(STATUS_ICON.Revive).useCnt(1).type(STATUS_TYPE.Sign, STATUS_TYPE.NonDefeat)
        .description('【所附属角色被击倒时：】移除此效果，使角色[免于被击倒]，并治疗该角色到1点生命值。')
        .handle((status, event) => {
            const { talent, hidx, cmds } = event;
            cmds.revive(1, hidx);
            if (talent) cmds.getStatus(121022, { isOppo: true });
            return { triggers: 'will-killed', exec: () => status.minusUseCnt() }
        }),

    121042: () => status('掠袭锐势').heroStatus().icon('ski,2').useCnt(2).type(STATUS_TYPE.Attack)
        .description('【结束阶段：】对所有附属有【sts122】的敌方角色造成1点[穿透伤害]。；[useCnt]')
        .handle((status, event) => ({
            triggers: 'phase-end',
            pdmg: 1,
            hidxs: event.eheros.allHidxs({ cdt: h => h.heroStatus.has(122) }),
            exec: () => status.minusUseCnt(),
        })),

    122013: () => status('纯水幻形·蛙').combatStatus().useCnt(1).useCnt(2, 'v4.3.0')
        .type(STATUS_TYPE.Barrier).summonId()
        .description('【我方出战角色受到伤害时：】抵消1点伤害。；[useCnt]'),

    122021: (isTalent: boolean = false) => status('水光破镜').heroStatus().icon(STATUS_ICON.Debuff).roundCnt(2).roundCnt(3, isTalent)
        .type(STATUS_TYPE.AddDamage, STATUS_TYPE.Usage).talent(isTalent)
        .description(`所附属角色切换到其他角色时元素骰费用+1${isTalent ? '，并且会使所附属角色受到的[水元素伤害]+1' : ''}。；[roundCnt]；（同一方场上最多存在一个此状态）`)
        .description(`所附属角色受到的[水元素伤害]+1${isTalent ? '，并且会使所附属角色切换到其他角色时元素骰费用+1' : ''}。；[roundCnt]；（同一方场上最多存在一个此状态）`, 'v4.8.0')
        .handle((status, _, ver) => ({
            addDiceHero: isCdt(ver.gte('v4.8.0') || ver.isOffline || status.isTalent, 1),
            getDmg: isCdt(ver.lt('v4.8.0') && !ver.isOffline || status.isTalent, 1),
            triggers: ['Hydro-getdmg', 'add-switch-from'],
            onlyOne: true,
        })),

    122031: () => status('水之新生').heroStatus().icon(STATUS_ICON.Revive).useCnt(1).type(STATUS_TYPE.Sign, STATUS_TYPE.NonDefeat)
        .description('【所附属角色被击倒时：】移除此效果，使角色[免于被击倒]，并治疗该角色到4点生命值。触发此效果后，角色造成的[物理伤害]变为[水元素伤害]，且[水元素伤害]+1。')
        .handle((status, event) => {
            const { hidx, cmds } = event;
            cmds.revive(4, hidx).getStatus(122037, { hidxs: hidx });
            return { triggers: 'will-killed', exec: () => status.minusUseCnt() }
        }),

    122032: () => readySkillStatus('涟锋旋刃', 22035),

    122033: () => status('暗流的诅咒').combatStatus().useCnt(2).type(STATUS_TYPE.Usage)
        .icon(STATUS_ICON.DebuffCostSkill)
        .description('【所在阵营的角色使用「元素战技」或「元素爆发」时：】需要多花费1个元素骰。；[useCnt]')
        .handle(status => ({
            triggers: ['skilltype2', 'skilltype3'],
            addDiceSkill: {
                skilltype2: [0, 0, 1],
                skilltype3: [0, 0, 1],
            },
            exec: () => status.minusUseCnt(),
        })),

    122037: () => status('水之新生·锐势').heroStatus().icon(STATUS_ICON.ElementAtkUp)
        .type(STATUS_TYPE.AddDamage, STATUS_TYPE.Enchant, STATUS_TYPE.Sign)
        .description('角色造成的[物理伤害]变为[水元素伤害]，且[水元素伤害]+1。')
        .handle(() => ({ attachEl: ELEMENT_TYPE.Hydro, addDmg: 1 })),

    122041: () => status('深噬之域').combatStatus().icon('ski,3').useCnt(0).maxCnt(3).type(STATUS_TYPE.Usage, STATUS_TYPE.Accumulate)
        .description('我方从手牌中[舍弃]或[调和]的卡牌，会被吞噬。；【每吞噬3张牌：】【hro】在回合结束时获得1点额外最大生命\\；如果其中存在[当前元素骰费用]相同的牌，则额外获得1点\\；如果3张均相同，再额外获得1点。〔（本回合结束时获得{pct}点）〕')
        .description('我方从手牌中[舍弃]或[调和]的卡牌，会被吞噬。；【每吞噬3张牌：】【hro】在回合结束时获得1点额外最大生命\\；如果其中存在原本元素骰费用值相同的牌，则额外获得1点\\；如果3张均相同，再额外获得1点。〔（本回合结束时获得{pct}点）〕', 'v6.4.0')
        .description('我方[舍弃]或[调和]的卡牌，会被吞噬。；【每吞噬3张牌：】【hro】在回合结束时获得1点额外最大生命\\；如果其中存在原本元素骰费用值相同的牌，则额外获得1点\\；如果3张均相同，再额外获得1点。〔（本回合结束时获得{pct}点）〕', 'v6.1.0')
        .description('我方[舍弃]或[调和]的卡牌，会被吞噬。；【每吞噬3张牌：】【hro】获得1点额外最大生命\\；如果其中存在原本元素骰费用值相同的牌，则额外获得1点\\；如果3张均相同，再额外获得1点。', 'v5.0.0')
        .variables('cost1', -1).variables('cost2', -1).variables('maxDice').variables('maxDiceCnt')
        .handle((status, event, ver) => {
            const { hcard, heros, trigger, cmds, source: isFromPile } = event;
            const triggers: Trigger[] = [];
            if (hcard) {
                triggers.push('reconcile');
                if (ver.lt('v6.1.0') || isFromPile == 0) triggers.push('discard');
            }
            if (ver.gte('v5.0.0') && status.perCnt != 0) triggers.push('phase-end');
            return {
                triggers,
                isAddTask: triggers.length > 0,
                exec: () => {
                    const hero = heros.get(status.id);
                    if (!hero) return;
                    if (trigger == 'phase-end') {
                        const cnt = -status.perCnt;
                        status.setPerCnt();
                        return cmds.getStatus([[122042, cnt]], { hidxs: hero.hidx }).addMaxHp(cnt, hero.hidx);
                    }
                    if (!hcard) return;
                    let cnt = 0;
                    const { cost1, cost2, maxDice } = status.variables;
                    const cost = hcard.currDiceCost;
                    if (cost > maxDice) {
                        status.variables.maxDice = cost;
                        status.variables.maxDiceCnt = 1;
                    } else if (cost == maxDice) {
                        ++status.variables.maxDiceCnt;
                    }
                    if (status.useCnt < 2) {
                        status.variables[`cost${status.useCnt + 1}`] = cost;
                        status.addUseCnt();
                    } else {
                        cnt = 4 - new Set([cost1, cost2, cost]).size;
                        status.setUseCnt();
                    }
                    if (cnt > 0) {
                        if (ver.lt('v5.0.0')) {
                            cmds.getStatus([[122042, cnt]], { hidxs: hero.hidx });
                            for (let i = 0; i < cnt; ++i) cmds.addMaxHp(1, hero.hidx, true);
                        }
                        status.minusPerCnt(cnt);
                    }
                }
            }
        }),

    122042: (cnt: number = 1) => status('奇异之躯').heroStatus().icon('ski,3')
        .type(STATUS_TYPE.Accumulate).useCnt(cnt).maxCnt(MAX_USE_COUNT)
        .description('每层为【hro】提供1点额外最大生命。'),

    122043: (useCnt: number = 1) => status('黑色幻影').combatStatus().useCnt(useCnt).type(STATUS_TYPE.Barrier).summonId()
        .description('【我方出战角色受到伤害时：】抵消1点伤害，然后[可用次数]-2。').barrierUsage(2),

    122052: () => status('水泡围困').heroStatus().roundCnt(1).icon('#')
        .type(STATUS_TYPE.Round, STATUS_TYPE.Sign, STATUS_TYPE.NonAction)
        .description('【角色无法使用技能。】（持续到回合结束）'),

    122053: () => readySkillStatus('水泡封锁（准备中）', 1220512, -122051),

    122081: () => status('水晶核心').heroStatus().icon(STATUS_ICON.Revive).useCnt(1).type(STATUS_TYPE.Sign, STATUS_TYPE.NonDefeat)
        .description('【所附属角色被击倒时：】移除此效果，使角色[免于被击倒]，并治疗该角色到1点生命值。')
        .handle((status, event) => {
            const { hidx, cmds, summons } = event;
            cmds.revive(1, hidx);
            const summon = summons.get(122082)?.id;
            if (summon) cmds.consumeUseCnt({ summon, cnt: 1 }).getStatus(status.id, { hidxs: hidx });
            return { triggers: 'will-killed', exec: () => status.minusUseCnt() }
        }),

    122083: () => readySkillStatus('蓄洪', 22085),

    123011: (isTalent: boolean = false) => status('潜行').heroStatus().useCnt(2).useCnt(3, isTalent)
        .type(STATUS_TYPE.Barrier, STATUS_TYPE.AddDamage).type(isTalent, STATUS_TYPE.Enchant).talent(isTalent)
        .description(`所附属角色受到的伤害-1，造成的伤害+1。；[useCnt]${isTalent ? '；所附属角色造成的[物理伤害]变为[火元素伤害]。' : ''}`)
        .handle((status, event) => {
            const { restDmg } = event;
            return {
                addDmg: 1,
                restDmg: isCdt(restDmg > -1, Math.max(0, restDmg - 1)),
                triggers: ['skill', 'reduce-dmg'],
                attachEl: isCdt(status.isTalent, ELEMENT_TYPE.Pyro),
                exec: () => status.minusUseCnt(),
            }
        }),

    123022: () => status('火之新生').heroStatus().icon(STATUS_ICON.Revive).useCnt(1).type(STATUS_TYPE.Sign, STATUS_TYPE.NonDefeat)
        .description('【所附属角色被击倒时：】移除此效果，使角色[免于被击倒]，并治疗该角色到4点生命值。此效果触发后，此角色造成的[火元素伤害]+1。')
        .description('【所附属角色被击倒时：】移除此效果，使角色[免于被击倒]，并治疗该角色到3点生命值。', 'v4.6.0')
        .handle((status, event, ver) => {
            const { hidx, cmds } = event;
            cmds.revive(ver.lt('v4.6.0') ? 3 : 4, hidx);
            if (ver.gte('v4.6.0')) cmds.getStatus(123026, { hidxs: hidx });
            return { triggers: 'will-killed', exec: () => status.minusUseCnt() }
        }),

    123024: () => status('渊火加护').heroStatus().useCnt(2)
        .type(STATUS_TYPE.Shield).type(ver => ver.gte('v4.6.0'), STATUS_TYPE.Attack)
        .description('为所附属角色提供2点[护盾]。此[护盾]耗尽后：对所有敌方角色造成1点[穿透伤害]。')
        .description('为所附属角色提供2点[护盾]。', 'v4.6.0')
        .handle((status, event, ver) => {
            if (status.useCnt > 0 || ver.lt('v4.6.0')) return;
            return { triggers: 'destroy', pdmg: 1, hidxs: event.eheros.allHidxs() }
        }),

    123026: () => status('火之新生·锐势').heroStatus().icon(STATUS_ICON.ElementAtkUp)
        .type(STATUS_TYPE.AddDamage, STATUS_TYPE.Sign)
        .description('角色造成的[火元素伤害]+1。')
        .handle(() => ({ addDmg: 1 })),

    123032: () => status('魔蝎祝福').combatStatus().icon('ski,2').useCnt(1).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.AddDamage)
        .description('我方使用【crd123031】的[特技]时：移除此效果，每有1层「魔蝎祝福」，就使此[特技]造成的伤害+1。；[useCnt]')
        .handle((status, event) => {
            if (event.skill?.id != 1230311) return;
            return { triggers: 'vehicle', addDmgCdt: status.useCnt, exec: () => status.dispose() }
        }),

    123033: (useCnt: number = 1) => status('炎之魔蝎·守势').heroStatus()
        .useCnt(useCnt).type(STATUS_TYPE.Barrier)
        .description('【附属角色受到伤害时：】抵消1点伤害。；[useCnt]'),

    123041: (useCnt: number = 1) => status('重甲蟹壳').heroStatus().useCnt(useCnt).maxCnt(MAX_USE_COUNT)
        .description('每层提供1点[护盾]，保护所附属角色。').type(STATUS_TYPE.Shield),

    123043: () => readySkillStatus('积蓄烈威', 23046),

    123051: (cnt: number = 1) => status('忿恨').heroStatus().icon('ski,3')
        .useCnt(cnt).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.AddDamage)
        .description('每层使所附属角色造成的伤害和「元素爆发」造成的[穿透伤害]+1。（可叠加，没有上限）')
        .handle(status => ({ triggers: 'skill-dmg', addDmgCdt: status.useCnt })),

    123052: () => status('弃置卡牌数').heroStatus().icon(STATUS_ICON.Buff)
        .useCnt(0).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.Usage, STATUS_TYPE.Accumulate, STATUS_TYPE.NonDestroy)
        .description('我方每[舍弃]6张卡牌，自身附属1层【sts123051】。；目前已弃置{useCnt}张卡牌。')
        .handle((status, event) => ({
            triggers: 'discard',
            exec: () => {
                const cnt = Math.floor((status.useCnt % 6 + 1) / 6);
                if (cnt > 0) event.cmds.getStatus([[123051, cnt]]);
                status.addUseCnt();
            }
        })),

    123061: () => status('金焰形态').heroStatus().icon('ski,3')
        .useCnt(1).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.Attack)
        .description('【结束阶段：】如果所附属角色为出战角色，则造成1点[火元素伤害]，对所有敌方后台角色造成1点[穿透伤害]。；[useCnt]')
        .handle((status, event) => {
            const { hero, talent, hcards, random, cmds } = event;
            let addDmg = 0;
            if (talent && hcards.length) {
                const [card] = random(hcards);
                addDmg = card.currDiceCost;
                cmds.discard({ card });
            }
            return {
                triggers: isCdt(hero.isFront, 'phase-end'),
                damage: 1 + addDmg,
                pdmg: 1,
                exec: () => status.minusUseCnt(),
            }
        }),

    123062: () => status('飞旋').heroStatus().type(STATUS_TYPE.Barrier).useCnt(1).maxCnt(MAX_USE_COUNT)
        .description('自身下次受到的伤害-1。；[useCnt]'),

    124011: () => readySkillStatus('猜拳三连击·剪刀', 24015),

    124012: () => readySkillStatus('猜拳三连击·布', 24016),

    124014: () => status('雷晶核心').heroStatus().icon(STATUS_ICON.Revive).useCnt(1).type(STATUS_TYPE.Sign, STATUS_TYPE.NonDefeat)
        .description('【所附属角色被击倒时：】移除此效果，使角色[免于被击倒]，并治疗该角色到1点生命值。')
        .handle((status, { hidx, cmds }) => (cmds.revive(1, hidx), {
            triggers: 'will-killed',
            exec: () => status.minusUseCnt(),
        })),

    124021: () => status('雷霆探针').combatStatus().icon('ski,3')
        .type(STATUS_TYPE.Sign, STATUS_TYPE.Usage).iconBg(DEBUFF_BG_COLOR).perCnt(1)
        .description('【所在阵营角色使用技能后：】对所在阵营出战角色附属【sts124022】。（每回合1次）')
        .handle((status, event) => {
            if (status.perCnt <= 0) return;
            event.cmds.getStatus(124022);
            return { triggers: 'skill', exec: () => status.minusPerCnt() }
        }),

    124022: () => status('雷鸣探知').heroStatus().icon(STATUS_ICON.Debuff).useCnt(1).perCnt(1, 'v4.4.0')
        .type(STATUS_TYPE.AddDamage, STATUS_TYPE.Sign).notResetPerCnt()
        .description('【所附属角色受到〖hro〗及其召唤物造成的伤害时：】移除此状态，使此伤害+1。；（同一方场上最多存在一个此状态。【hro】的部分技能，会以所附属角色为目标。）')
        .description('【此状态存在期间，可以触发1次：】所附属角色受到〖hro〗及其召唤物造成的伤害+1。；（同一方场上最多存在一个此状态。【hro】的部分技能，会以所附属角色为目标。）', 'v4.4.0')
        .handle((status, event, ver) => {
            const { source, isSummon } = event;
            if (source != getHidById(status.id) && isSummon != 124023) return;
            return {
                triggers: 'getdmg',
                getDmg: 1,
                onlyOne: true,
                exec: () => {
                    if (ver.lt('v4.4.0')) status.minusPerCnt();
                    else status.minusUseCnt();
                }
            }
        }),

    124032: (isTalent: boolean = false, useCnt: number = 2) => status('原海明珠').heroStatus()
        .type(STATUS_TYPE.Barrier, STATUS_TYPE.Usage).talent(isTalent).useCnt(useCnt).perCnt(1).perCnt(2, isTalent)
        .description(`【所附属角色受到伤害时：】抵消1点伤害。；【每回合${isTalent ? 2 : 1}次：】抵消来自召唤物的伤害时不消耗[可用次数]。；[useCnt]；【我方宣布结束时：】如果所附属角色为「出战角色」，则抓1张牌。`)
        .handle((status, event) => {
            const { restDmg, hero, isSummon, cmds } = event;
            if (restDmg >= 0) {
                if (restDmg == 0) return;
                const smnDmg = isSummon > -1 && status.perCnt > 0;
                return { restDmg: restDmg - 1, exec: () => { smnDmg ? status.minusPerCnt() : status.minusUseCnt() } }
            }
            if (!hero.isFront) return;
            cmds.getCard(1);
            return { triggers: 'end-phase' }
        }),

    124042: (useCnt: number = 0) => status('雷萤护罩').combatStatus().useCnt(1 + Math.min(3, useCnt)).type(STATUS_TYPE.Shield)
        .description('为我方出战角色提供1点[护盾]。；【创建时：】如果我方场上存在【smn124041】，则额外提供其[可用次数]的[护盾]。（最多额外提供3点[护盾]）'),

    124043: () => readySkillStatus('霆电迸发', 24044),

    124044: () => status('雷压').combatStatus().icon(STATUS_ICON.Debuff).useCnt(0).maxCnt(3)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Accumulate)
        .description('每当我方累积打出3张行动牌，就会触发敌方场上【smn124041】的效果。（使【smn124041】的[可用次数]+1）')
        .handle((status, event) => ({
            triggers: 'card',
            exec: () => {
                status.addUseCnt();
                const summon = event.esummons.get(124041);
                if (status.useCnt >= 3 && summon && summon.useCnt < 3) {
                    summon.addUseCnt();
                    status.setUseCnt();
                }
            },
        })),

    124052: (useCnt: number = 0) => status('雷锥陷阱').combatStatus().icon('ski,2').useCnt(useCnt).maxCnt(3)
        .type(STATUS_TYPE.Attack).iconBg(DEBUFF_BG_COLOR)
        .description('【所在阵营的角色使用技能后：】对所在阵营的出战角色造成2点[雷元素伤害]。；【[可用次数]：初始为创建时所弃置的〖crd124051〗张数。（最多叠加到3）】')
        .handle(status => ({
            damage: 2,
            element: DAMAGE_TYPE.Electro,
            isSelf: true,
            triggers: 'after-skill',
            exec: () => status.minusUseCnt(),
        })),

    124053: () => coolDownStatus('噬骸能量块', 124051),

    124061: () => status('雷之新生').heroStatus().icon(STATUS_ICON.Revive).useCnt(1).type(STATUS_TYPE.Sign, STATUS_TYPE.NonDefeat)
        .description('【所附属角色被击倒时：】移除此效果，使角色[免于被击倒]，并治疗该角色到4点生命值。此效果触发后，此角色造成的[雷元素伤害]+1。')
        .handle((status, event) => {
            const { hidx, cmds } = event;
            cmds.revive(4, hidx).getStatus(124062, { hidxs: hidx });
            return { triggers: 'will-killed', exec: () => status.minusUseCnt() }
        }),

    124062: () => status('雷之新生·锐势').heroStatus().icon(STATUS_ICON.ElementAtkUp)
        .type(STATUS_TYPE.AddDamage, STATUS_TYPE.Sign)
        .description('角色造成的[雷元素伤害]+1。')
        .handle(() => ({ addDmg: 1 })),

    125021: () => status('坍毁').heroStatus().icon(STATUS_ICON.Debuff).useCnt(1).type(STATUS_TYPE.AddDamage)
        .description('所附属角色受到的[物理伤害]或[风元素伤害]+2。；[useCnt]')
        .handle((status, event) => ({
            triggers: ['Physical-getdmg', 'Anemo-getdmg'],
            getDmg: 2,
            exec: () => {
                const { hero, heros, eheros, cmds } = event;
                status.minusUseCnt();
                const talent = eheros.get(status.id)?.talentSlot;
                if (hero.isFront && status.useCnt == 0 && talent && talent.perCnt > 0) {
                    talent.minusPerCnt();
                    cmds.getStatus(125021, { hidxs: heros.getNextBackHidx() });
                }
            }
        })),

    125022: () => readySkillStatus('风龙吐息', 25025, -1),

    125023: () => readySkillStatus('风龙吐息', 25026, -1),

    125032: () => status('亡风啸卷（生效中）').combatStatus().icon(STATUS_ICON.Special).roundCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign)
        .description('【本回合中我方下次切换角色后】：生成1个出战角色类型的元素骰。')
        .handle((status, event) => ({
            triggers: 'switch-from',
            isAddTask: true,
            exec: () => {
                status.dispose();
                event.cmds.getDice(1, { mode: CMD_MODE.FrontHero });
            }
        })),

    125041: () => readySkillStatus('舍身架势', 25045),

    125042: () => readySkillStatus('怒风循击', 25046),

    126011: () => status('岩盔').heroStatus().useCnt(3).type(STATUS_TYPE.Barrier)
        .description('【所附属角色受到伤害时：】抵消1点伤害。；抵消[岩元素伤害]时，需额外消耗1次[可用次数]。；[useCnt]')
        .handle((status, event) => {
            const { restDmg, dmgElement, hero } = event;
            if (restDmg <= 0) return;
            return {
                restDmg: restDmg - 1,
                exec: () => {
                    status.minusUseCnt();
                    if (status.useCnt > 0 && dmgElement == DAMAGE_TYPE.Geo) status.minusUseCnt();
                    if (status.useCnt == 0) hero.heroStatus.get(126012)?.dispose();
                }
            }
        }),

    126012: () => status('坚岩之力').heroStatus().icon(STATUS_ICON.ElementAtkUp).perCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage, STATUS_TYPE.Enchant, STATUS_TYPE.Sign)
        .description('角色造成的[物理伤害]变为[岩元素伤害]。；【每回合1次：】角色造成的伤害+1。；【角色所附属的〖sts126011〗被移除后：】也移除此状态。')
        .handle(status => ({
            addDmg: status.perCnt,
            triggers: 'skill',
            attachEl: ELEMENT_TYPE.Geo,
            exec: () => status.perCnt > 0 && status.minusPerCnt(),
        })),

    126021: () => status('磐岩百相·元素汲取').heroStatus().icon(STATUS_ICON.Buff).useCnt(0).maxCnt(4)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Accumulate, STATUS_TYPE.NonDestroy)
        .description('角色可以汲取‹1冰›/‹2水›/‹3火›/‹4雷›元素的力量，然后根据所汲取的元素类型，获得技能‹1【rsk66013】›/‹2【rsk66023】›/‹3【rsk66033】›/‹4【rsk66043】›。（角色同时只能汲取一种元素，此状态会记录角色已汲取过的元素类型数量）；【角色汲取了一种和当前不同的元素后：】生成1个所汲取元素类型的元素骰。')
        .handle((status, event) => {
            const { hero, hidx, skill, trigger, cmds } = event;
            const triggers: Trigger[] = [];
            const sts126022 = hero.heroStatus.get(126022);
            if (sts126022) triggers.push('Cryo-getdmg', 'Hydro-getdmg', 'Pyro-getdmg', 'Electro-getdmg');
            const isSkill = skill?.id == 26022 && trigger.startsWith('elReaction-Geo:');
            if (isSkill) triggers.push('elReaction-Geo');
            return {
                triggers,
                exec: () => {
                    const curElCode = hero.UI.srcs.indexOf(hero.UI.src);
                    const drawElCode = isSkill ?
                        ELEMENT_CODE[ELEMENT_TYPE[trigger.split(':')[1] as ElementType]] :
                        ELEMENT_CODE[ELEMENT_TYPE[trigger.split('-')[0] as ElementType]];
                    if (drawElCode == curElCode) {
                        if (isSkill) return cmds.getStatus(126022, { hidxs: hidx });
                        return;
                    }
                    if (sts126022 && trigger.endsWith('getdmg')) sts126022.minusUseCnt();
                    const isDrawed = status.perCnt != 0;
                    hero.UI.src = hero.UI.srcs[drawElCode];
                    let els = -status.perCnt;
                    if ((els >> drawElCode - 1 & 1) == 0) {
                        els |= 1 << drawElCode - 1;
                        status.addUseCnt();
                        status.setPerCnt(-els);
                    }
                    cmds.getDice(1, { element: ELEMENT_CODE_KEY[drawElCode] });
                    if (isDrawed) cmds.loseSkill(hidx, 2);
                    cmds.getSkill(hidx, 66003 + drawElCode * 10, 2);
                }
            }
        }),

    126022: () => status('磐岩百相·元素凝晶').heroStatus().icon('ski,1').useCnt(1).type(STATUS_TYPE.Sign)
        .explains('rsk66013', 'rsk66023', 'rsk66033', 'rsk66043')
        .description('【角色受到‹1冰›/‹2水›/‹3火›/‹4雷›元素伤害后：】如果角色当前未汲取该元素的力量，则移除此状态，然后角色[汲取对应元素的力量]。'),

    126031: (isTalent: boolean = false, ucnt: number = 1) => status('黄金侵蚀').heroStatus().useCnt(ucnt).maxCnt(isTalent ? 5 : 3)
        .icon(STATUS_ICON.Dot).type(STATUS_TYPE.Attack)
        .description('【结束阶段：】如果所附属角色位于后台，则此效果每有1次[可用次数]，就对所附属角色造成1点[穿透伤害]。；【[可用次数]：1】（可叠加，最多叠加到3次）')
        .handle((status, event) => {
            const { hero, hidx, eheros } = event;
            const isTalent = eheros.get(status.id)?.talentSlot;
            if (hero.isFront && !isTalent) return;
            return {
                triggers: 'phase-end',
                pdmg: status.useCnt,
                hidxs: hidx,
                isSelf: true,
                exec: () => status.minusUseCnt(),
            }
        }),

    126041: () => status('摧岩伟力').heroStatus().useCnt(1).maxCnt(MAX_USE_COUNT)
        .type(STATUS_TYPE.AddDamage).icon('#')
        .description('所附属角色造成的伤害+1，对处于[护盾]或减伤状态下的敌方角色则改为造成的伤害+3。；[useCnt]')
        .handle((status, event) => {
            const { eDmgedHero, eCombatStatus } = event;
            const isAddExtraDmg = eDmgedHero.hasSubHurt || (eDmgedHero.isFront && eCombatStatus.hasSubHurt);
            return {
                triggers: 'skill-dmg',
                addDmgCdt: isAddExtraDmg ? 3 : 1,
                exec: () => status.minusUseCnt(),
            }
        }),

    126042: () => readySkillStatus('巨铖强袭', 26045),

    126043: () => readySkillStatus('大师之击', 26047),

    126051: () => status('低重力背景').combatStatus().roundCnt(2).type(STATUS_TYPE.Usage).icon(STATUS_ICON.Special)
        .description('【双方角色使用技能后：】该角色附属【sts126053】并切换至下一名角色。；[roundCnt]')
        .handle((_, event) => {
            const { cmds, trigger, skill } = event;
            if (skill?.id == 26053) return;
            const isOppo = trigger == 'after-skill-oppo';
            cmds.getStatus(126053, { isOppo }).switchAfter(isOppo);
            return { triggers: ['after-skill', 'after-skill-oppo'] }
        }),

    126052: () => status('振荡冲击').combatStatus().useCnt(2).roundCnt(2).type(STATUS_TYPE.Attack).icon('ski,2')
        .description('【结束阶段：】对所有未附属【sts126053】的角色造成1点[穿透伤害]。；[roundCnt]')
        .handle((status, event) => {
            const { cmds, heros, eheros } = event;
            cmds.attack(1, DAMAGE_TYPE.Pierce, { hidxs: heros.allHidxs({ cdt: h => !h.heroStatus.has(126053) }), isOppo: false })
                .attack(1, DAMAGE_TYPE.Pierce, { hidxs: eheros.allHidxs({ cdt: h => !h.heroStatus.has(126053) }) });
            return { triggers: 'phase-end', exec: () => status.minusUseCnt() }
        }),

    126053: () => status('回避').heroStatus().roundCnt(1).icon('#')
        .description('本回合结束阶段不会受到来自【sts126052】的伤害。；[roundCnt]'),

    126054: () => status('力场操控').heroStatus().roundCnt(1).type(STATUS_TYPE.Sign, STATUS_TYPE.Usage).icon(STATUS_ICON.Special)
        .description('本回合中，该角色下次「普通攻击」少花费1个[无色元素骰]。')
        .handle((status, event) => ({
            triggers: isCdt(event.isMinusDiceSkill, 'skilltype1'),
            minusDiceSkill: { skilltype1: [0, 1, 0] },
            exec: () => status.dispose(),
        })),

    127011: () => status('活化激能').heroStatus().useCnt(0).maxCnt(3).type(STATUS_TYPE.Usage, STATUS_TYPE.Accumulate).icon('#')
        .description('【本角色造成或受到元素伤害后：】累积1层「活化激能」。（最多累积3层）；【结束阶段：】如果「活化激能」层数已达到上限，就将其清空。同时，角色失去所有[充能]。')
        .handle((status, event) => {
            const { trigger, hero, hidx, talent, cmds } = event;
            const triggers: Trigger[] = ['skilltype3'];
            const maxCnt = status.maxCnt + +!!talent;
            if (status.useCnt == maxCnt) triggers.push('phase-end');
            else triggers.push('el-dmg', 'el-getdmg');
            return {
                triggers,
                isAddTask: trigger == 'phase-end',
                exec: () => {
                    if (trigger == 'skilltype3') {
                        status.setUseCnt();
                        return;
                    }
                    if (trigger == 'phase-end') {
                        status.setUseCnt();
                        return cmds.getEnergy(-hero.energy, { hidxs: hidx });
                    }
                    if (status.useCnt < maxCnt) status.addUseCnt(true);
                },
            }
        }),

    127026: (useCnt: number = 1) => status('绿洲之滋养').combatStatus().icon('ski,1')
        .type(STATUS_TYPE.Usage).useCnt(useCnt).maxCnt(3)
        .description('【我方打出〖crd127021〗时：】少花费1个元素骰。；[useCnt]')
        .handle((status, event) => {
            const { hcard, isMinusDiceCard } = event;
            if (!isMinusDiceCard || hcard?.id != 127021) return;
            return { triggers: 'card', minusDiceCard: 1, exec: () => status.minusUseCnt() }
        }),

    127027: () => status('重燃的绿洲之心').heroStatus().icon('ski,2')
        .type(STATUS_TYPE.Attack, STATUS_TYPE.AddDamage, STATUS_TYPE.Sign)
        .description('所附属角色造成的伤害+3。；【所附属角色使用技能后：】移除我方场上的【sts127026】，每移除1层就治疗所附属角色1点。')
        .handle((_, event) => {
            const sts127026 = event.combatStatus.get(127026);
            return {
                triggers: 'after-skill',
                addDmg: 3,
                heal: sts127026?.useCnt,
                exec: () => sts127026?.dispose(),
            }
        }),

    127028: () => shieldHeroStatus('绿洲之庇护', 1).useCnt(2, 'v5.1.0')
        .description('提供2点[护盾]，保护所附属角色。', 'v5.1.0'),

    127029: () => status('绿洲之心').combatStatus().icon('ski,2').useCnt(0).maxCnt(4)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Accumulate)
        .description('我方召唤4个【smn127022】后，我方【hro】附属【sts127027】，并获得1点[护盾]。')
        .description('我方召唤4个【smn127022】后，我方【hro】附属【sts127027】，并获得2点[护盾]。', 'v5.1.0')
        .handle((status, event) => {
            const { hcard, heros, summons, cmds } = event;
            if (summons.length == MAX_SUMMON_COUNT || (hcard?.id != 127021 && status.useCnt < 4)) return;
            return {
                triggers: ['card', 'discard'],
                exec: () => {
                    status.addUseCnt(+!!(hcard?.id == 127021));
                    if (status.useCnt < 4) return;
                    status.dispose();
                    cmds.getStatus([127027, 127028], { hidxs: heros.get(status.id)?.hidx });
                }
            }
        }),

    127033: () => status('灵蛇祝福').combatStatus().icon('ski,2').useCnt(1).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.AddDamage)
        .description('我方使用【crd127032】的[特技]时：此[特技]造成的伤害+1，并且不消耗【crd127032】的[可用次数]。；[useCnt]')
        .handle((status, event) => {
            if (event.skill?.id != 1270321) return;
            return { triggers: 'vehicle', addDmgCdt: 1, exec: () => status.minusUseCnt() }
        }),

    127041: () => status('食足力增').heroStatus().icon(STATUS_ICON.Buff).useCnt(1).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.AddDamage)
        .description('每层使自身下次造成的伤害+1。（可叠加，没有上限，每次最多生效2层）')
        .description('自身下次造成的伤害+1。（可叠加，没有上限）', 'v6.0.0')
        .handle((status, _, ver) => {
            const addDmg = ver.lt('v6.0.0') ? 1 : Math.min(2, status.useCnt);
            return { triggers: 'skill', addDmg, exec: () => status.minusUseCnt(addDmg) }
        }),

    127042: () => status('食足体健').heroStatus().icon(STATUS_ICON.Buff).useCnt(1).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.Barrier)
        .description('自身下次受到的伤害-1。（可叠加，没有上限）').barrierCnt(1),

    127051: () => readySkillStatus('催萌腐草', 27055),

    163011: () => status('炽热').heroStatus().useCnt(1).type(STATUS_TYPE.Attack, STATUS_TYPE.Usage)
        .icon('pyro-dice').iconBg(DEBUFF_BG_COLOR)
        .description('【结束阶段：】对所附属角色造成1点[火元素伤害]。；[useCnt]；所附属角色被附属【sts121022】时，移除此效果。')
        .handle((status, event) => {
            const { trigger, hero } = event;
            if (trigger == 'enter') return { triggers: trigger, exec: () => hero.heroStatus.get(121022)?.dispose() }
            return {
                damage: 1,
                element: DAMAGE_TYPE.Pyro,
                isSelf: true,
                triggers: 'phase-end',
                exec: () => status.minusUseCnt(),
            }
        }),

    211142: () => status('五重天的寒雨（生效中）').combatStatus().useCnt(2)
        .icon(STATUS_ICON.AtkUp).type(STATUS_TYPE.AddDamage)
        .description('我方下次造成的[水元素伤害]和[火元素伤害]+1。；[useCnt]')
        .handle(status => ({ triggers: ['Hydro-dmg', 'Pyro-dmg'], addDmgCdt: 1, exec: () => status.minusUseCnt() })),

    212033: () => status('天步真原（生效中）').combatStatus().icon(STATUS_ICON.Buff).from(212032)
        .description('我方下次蒸发反应造成的伤害+2。').type(STATUS_TYPE.Sign, STATUS_TYPE.AddDamage)
        .handle(status => ({ triggers: 'Vaporize', addDmgCdt: 2, exec: () => status.dispose() })),

    212062: () => status('镜华风姿（生效中）').heroStatus().icon(STATUS_ICON.Special).roundCnt(1)
        .type(STATUS_TYPE.Round, STATUS_TYPE.Usage, STATUS_TYPE.Sign)
        .description('本回合中，所附属角色下次「普通攻击」少花费2个[无色元素骰]。')
        .handle((status, event) => ({
            triggers: isCdt(event.isMinusDiceSkill, 'skilltype1'),
            minusDiceSkill: { skilltype1: [0, 2, 0] },
            exec: () => status.dispose(),
        })),

    215033: () => status('颂时风若（生效中）').heroStatus().from(215032).icon(STATUS_ICON.Buff).useCnt(2).roundCnt(1)
        .type(STATUS_TYPE.Enchant, STATUS_TYPE.Usage).icon(STATUS_ICON.Enchant)
        .description('本回合中所附属角色下2次「普通攻击」造成的[物理伤害]变为[风元素伤害]，并且少花费2个[无色元素骰]。')
        .handle(status => ({
            triggers: 'skilltype1',
            attachEl: ELEMENT_TYPE.Anemo,
            minusDiceSkill: { skilltype1: [0, 2, 0] },
            exec: () => status.minusUseCnt(),
        })),

    216113: () => hero1611sts2(ELEMENT_TYPE.Geo),

    216114: () => hero1611sts2(ELEMENT_TYPE.Hydro),

    216115: () => hero1611sts2(ELEMENT_TYPE.Pyro),

    216116: () => hero1611sts2(ELEMENT_TYPE.Cryo),

    216117: () => hero1611sts2(ELEMENT_TYPE.Electro),

    221052: () => status('浮彩·冰凌').combatStatus().icon(STATUS_ICON.Buff)
        .useCnt(1).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.Attack)
        .description('【打出〖crd121051〗时：】造成等于此状态层数点[冰元素伤害]。')
        .handle((status, event) => ({
            triggers: isCdt(event.hcard?.id == 121051, 'card'),
            damage: status.useCnt,
            element: DAMAGE_TYPE.Cryo,
            exec: () => status.dispose(),
        })),

    221053: () => status('浮彩·多重').combatStatus().icon(STATUS_ICON.Buff)
        .useCnt(1).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.Usage)
        .description('【打出〖crd121051〗时：】召唤【smn121052】。（【smn121052】造成的伤害等于此状态层数）')
        .handle((status, event) => ({
            triggers: isCdt(event.hcard?.id == 121051, 'card'),
            summon: [[121052, status.useCnt]],
            exec: () => status.dispose(),
        })),

    221054: () => status('浮彩·实像').combatStatus().icon(STATUS_ICON.Buff)
        .useCnt(1).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.Usage)
        .description('【打出〖crd121051〗时：】抓等于此状态层数张牌。')
        .handle((status, event) => ({
            triggers: isCdt(event.hcard?.id == 121051, 'card'),
            exec: () => {
                event.cmds.getCard(status.useCnt);
                status.dispose();
            }
        })),

    221055: () => status('浮彩·支柱').combatStatus().icon(STATUS_ICON.Buff)
        .useCnt(1).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.Usage)
        .description('【打出〖crd121051〗时：】生成等于此状态层数层【sts203】。')
        .handle((status, event) => ({
            triggers: isCdt(event.hcard?.id == 121051, 'card'),
            status: [[203, status.useCnt]],
            exec: () => status.dispose(),
        })),

    221056: () => status('浮彩·坚冰').combatStatus().icon(STATUS_ICON.Buff)
        .useCnt(1).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.Usage)
        .description('【打出〖crd121051〗时：】使我方出战角色附属等于此状态层数层【sts172】。')
        .handle((status, event) => ({
            triggers: isCdt(event.hcard?.id == 121051, 'card'),
            status: [[172, status.useCnt]],
            exec: () => status.dispose(),
        })),

    221057: () => status('浮彩·迅影').combatStatus().icon(STATUS_ICON.Buff)
        .useCnt(1).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.Usage)
        .description('【打出〖crd121051〗时：】赋予我方[当前元素骰费用]最高的1张随机手牌等于此状态层数层【sts202】。')
        .description('打出【crd121051】少花费等于此状态层数个元素骰。', 'v7.0.0')
        .handle((status, event, ver) => {
            const { hcard, isMinusDiceCard, minusDiceCard: mdc, cmds } = event;
            if (hcard?.id != 121051) return;
            if (ver.lt('v7.0.0')) {
                if (!isMinusDiceCard) return;
                return { triggers: 'card', minusDiceCard: status.useCnt, exec: () => status.minusUseCnt(hcard.rawDiceCost - mdc) }
            }
            cmds.getStatus([[202, status.useCnt]], { cnt: 1, mode: CMD_MODE.HighHandCard });
            return { triggers: 'card', exec: () => status.dispose() }
        }),

    222062: () => status('元素生命·水').heroStatus().icon(STATUS_ICON.Special)
        .roundCnt(2).type(STATUS_TYPE.ImmuneDamage, STATUS_TYPE.Usage)
        .description('角色总是[附着水元素]，并且免疫[水元素伤害]。；[roundCnt]'),

    223052: () => status('罔极盛怒（生效中）').heroStatus().icon(STATUS_ICON.Buff)
        .useCnt(1).type(STATUS_TYPE.AddDamage, STATUS_TYPE.Sign)
        .description('所附属角色下次造成的伤害+1。')
        .handle(status => ({ triggers: 'skill-dmg', addDmgCdt: 1, exec: () => status.minusUseCnt() })),

    300001: () => status('旧时庭园（生效中）').combatStatus().icon(STATUS_ICON.Buff).roundCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(330001)
        .description('本回合中，我方下次打出「武器」或「圣遗物」装备牌时少花费2个元素骰。')
        .handle((status, event) => {
            const { isMinusDiceWeapon, isMinusDiceRelic } = event;
            if (!isMinusDiceWeapon && !isMinusDiceRelic) return;
            return { triggers: 'card', minusDiceCard: 2, exec: () => status.dispose() }
        }),

    300002: () => status('自由的新风（生效中）').combatStatus().roundCnt(1).icon(STATUS_ICON.Special)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(330004)
        .description('【本回合中，轮到我方行动期间有对方角色被击倒时：】本次行动结束后，我方可以再连续行动一次。；[useCnt]')
        .handle(continuousActionHandle),

    300003: () => status('裁定之时（生效中）').combatStatus()
        .useCnt(3, 'v6.4.0').useCnt(3, 'v5').roundCnt(1).from(330006)
        .type(ver => ver.lt('v6.4.0'), STATUS_TYPE.NonEvent)
        .type(ver => ver.gte('v6.4.0'), STATUS_TYPE.Usage, STATUS_TYPE.Sign)
        .description('【本回合中，我方下次打出事件牌后：】赋予敌方手牌中所有事件牌【sts208】。；【本回合中，我方[舍弃]手牌后：】将我方手牌中2张[当前元素骰费用]最高的卡牌置入牌组底。')
        .description('本回合中，我方打出的事件牌无效。；[useCnt]', 'v6.4.0', 'v5')
        .handle((_, event, ver) => {
            if (ver.lt('v6.4.0')) return;
            const { hcard, trigger, cmds, source: isFromPile } = event;
            const triggers: Trigger[] = [];
            if (isFromPile == 0) triggers.push('discard');
            if (hcard?.type == CARD_TYPE.Event) triggers.push('card');
            if (trigger == 'card') cmds.getStatus(208, { cnt: MAX_HANDCARDS_COUNT, cardFilter: c => c.type == CARD_TYPE.Event });
            else cmds.putCard({ cnt: 2, mode: CMD_MODE.HighHandCard });
            return { triggers }
        }),

    300004: () => status('抗争之日·碎梦之时（生效中）').heroStatus()
        .useCnt(4).roundCnt(1).type(STATUS_TYPE.Barrier).from(330007)
        .description('本回合中，所附属角色受到的伤害-1。；[useCnt]'),

    300005: () => status('赦免宣告（生效中）').heroStatus().icon(STATUS_ICON.Buff).roundCnt(2).roundCnt(1, 'v5.8.0')
        .type(STATUS_TYPE.Round, STATUS_TYPE.Usage).type(ver => ver.lt('v5.8.0'), STATUS_TYPE.Sign).from(330009)
        .description('所附属角色免疫冻结、眩晕、石化等无法使用技能的效果，并且该角色为「出战角色」时不会因效果而切换。；[roundCnt]')
        .description('本回合中，所附属角色免疫冻结、眩晕、石化等无法使用技能的效果，并且该角色为「出战角色」时不会因效果而切换。', 'v5.8.0')
        .handle((_, event) => {
            const { hidx, sourceStatus, sourceHidx, trigger } = event;
            if (trigger == 'pre-switch') return { triggers: 'pre-switch', isInvalid: true }
            if (hidx != sourceHidx || !sourceStatus?.hasType(STATUS_TYPE.NonAction)) return;
            return { triggers: 'pre-get-status', isInvalid: true }
        }),

    300007: () => status('斗争之火（生效中）').heroStatus().icon(STATUS_ICON.AtkUp).roundCnt(1)
        .type(STATUS_TYPE.AddDamage).from(300006)
        .description('本回合中出战角色造成的伤害+1。')
        .handle(() => ({ triggers: 'skill', addDmg: 1 })),

    300010: () => status('另一侧的霜月·生效中').combatStatus().from(330013)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign)
        .description('【行动阶段开始时：】赋予我方随机1张手牌【sts202】。')
        .handle(() => ({ triggers: 'phase-start', status: 202 })),

    300011: () => status('月华').combatStatus().icon('#').type(STATUS_TYPE.Attack, STATUS_TYPE.Sign).from(330014)
        .description('【行动阶段开始时：】治疗我方场上所有角色3点。 ')
        .handle((status, event) => {
            const { cmds, heros } = event;
            cmds.heal(3, { hidxs: heros.allHidxs() });
            return { triggers: 'phase-start', exec: () => status.dispose() }
        }),

    300012: (c1: number, c2: number, c3: number) => status('重临').combatStatus().icon('#').from(330014)
        .type(STATUS_TYPE.Usage).useCnt(2).variables('c1', c1).variables('c2', c2).variables('c3', c3)
        .description('【行动阶段开始时：】若此牌倒计时为0，则将所[舍弃]的3张牌加入手牌，并赋予这些牌3层【sts202】。')
        .handle((status, event) => {
            if (status.useCnt == 1) {
                event.cmds.getCard(3, { card: [c1, c2, c3] })
                    .callback((cmds, cards) => cmds.getStatus([[202, 3]], { cnt: 3, card: cards?.map(c => c.entityId) }));
            }
            return { triggers: 'phase-start', exec: () => status.minusUseCnt() }
        }),

    301018: () => status('严格禁令').combatStatus()
        .useCnt(1).roundCnt(1).type(STATUS_TYPE.NonEvent).from(321018)
        .description('本回合中，所在阵营打出的事件牌无效。；[useCnt]'),

    301019: () => status('悠远雷暴').heroStatus().useCnt(1)
        .type(STATUS_TYPE.Attack).icon(STATUS_ICON.Dot).from(321019)
        .description('【结束阶段：】对所附属角色造成2点[穿透伤害]。；[useCnt]')
        .handle((status, event) => ({
            triggers: 'phase-end',
            pdmg: 2,
            hidxs: event.hidx,
            isSelf: true,
            exec: () => status.minusUseCnt(),
        })),

    301021: () => coolDownStatus('禁忌知识', 301020),

    301022: () => status('赤王陵（生效中）').combatStatus()
        .icon(STATUS_ICON.Debuff).roundCnt(1).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(321020)
        .description('直到本回合结束前，所在阵营每抓1张牌，就立刻生成1张【crd301020】，随机地置入我方牌库中。')
        .handle((_, { cmds }) => ({
            triggers: 'drawcard',
            isAddTask: true,
            exec: () => cmds.addCard(1, 301020),
        })),

    301023: () => status('圣火竞技场（生效中）').heroStatus()
        .icon(STATUS_ICON.AtkUp).roundCnt(2).type(STATUS_TYPE.AddDamage).from(321022)
        .description('角色造成的伤害+1。；[roundCnt]')
        .handle(() => ({ addDmg: 1 })),

    301024: (cnt: number = 1) => status('「花羽会」（生效中）').heroStatus().useCnt(cnt).maxCnt(MAX_USE_COUNT)
        .icon(STATUS_ICON.Special).type(STATUS_TYPE.Usage).from(321026)
        .description('下次切换至前台时，回复1个对应元素的骰子。（可叠加，每次触发一层）')
        .handle((status, event) => {
            const { heros, hidx, cmds } = event;
            cmds.getDice(1, { element: heros[hidx].element });
            return {
                triggers: 'switch-to',
                isAddTask: true,
                exec: () => status.minusUseCnt()
            }
        }),

    301025: (cnt: number) => status('锻炼').heroStatus().useCnt(cnt).maxCnt(5)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.AddDamage).from(321028)
        .description('自身层数到达3时，治疗所附属角色1点\\；若自身层数等于5，则所附属角色造成的伤害+1。（可叠加，最多叠加到5层）')
        .handle(status => {
            if (status.useCnt < 5) return;
            return { triggers: 'skill-dmg', addDmgCdt: 1 }
        }),

    301032: () => status('星轨王城（生效中）').combatStatus().useCnt(1)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(321030)
        .description('下次打出【crd301033】时少花费1个元素骰。')
        .handle((status, event) => {
            const { hcard, isMinusDiceCard } = event;
            if (!isMinusDiceCard || hcard?.id != 301033) return;
            return { triggers: 'card', minusDiceCard: 1, exec: () => status.dispose() }
        }),

    301037: () => status('星轨王城（生效中）').combatStatus().useCnt(1)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(321030)
        .description('下次打出的【crd301033】效果量+1。')
        .handle((status, event) => {
            const { sourceSummon } = event;
            if (!sourceSummon || sourceSummon.id != 301028) return;
            return {
                triggers: 'summon-generate',
                exec: () => {
                    ++sourceSummon.damage;
                    status.dispose();
                }
            }
        }),

    301040: () => status('水仙十字圣剑（生效中）').heroStatus()
        .type(STATUS_TYPE.Attack, STATUS_TYPE.Sign).icon(STATUS_ICON.AtkSelf).from(301039)
        .description('【所附属角色[重击]后：】造成5点该角色元素类型的伤害。')
        .handle((_, event) => {
            const { isChargedAtk, hero } = event;
            if (!isChargedAtk) return;
            return { triggers: 'after-skilltype1', damage: 5, element: hero.element }
        }),

    301042: () => status('层岩巨渊（生效中）').combatStatus().useCnt(0).resetUseCnt()
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Accumulate).icon(STATUS_ICON.Buff).from(321040)
        .description('【我方本回合内打出2张名称不存在于本局最初牌组的牌时：】生成3个万能元素骰，然后弃置【crd321040】。')
        .handle((status, event) => {
            const { hcard, playerInfo: { initCardIds }, cmds } = event;
            if (!hcard || initCardIds.includes(hcard.id)) return;
            return {
                triggers: 'card',
                isTrigger: status.useCnt == 1,
                isAddTask: status.useCnt == 1,
                exec: () => {
                    if (status.addUseCnt() < 2) return;
                    cmds.getDice(3, { element: DICE_COST_TYPE.Omni });
                    status.dispose();
                }
            }
        }),

    301101: (useCnt: number) => status('千岩之护').heroStatus()
        .useCnt(useCnt).type(STATUS_TYPE.Shield).from(311402)
        .description('根据「璃月」角色的数量提供[护盾]，保护所附属角色。'),

    301102: () => status('千年的大乐章·别离之歌').combatStatus()
        .icon(STATUS_ICON.AtkUp).roundCnt(2).from(311205)
        .description('我方角色造成的伤害+1。；[roundCnt]')
        .type(STATUS_TYPE.Round, STATUS_TYPE.AddDamage)
        .handle(() => ({ addDmg: 1 })),

    301103: (name: string) => senlin1Status(name).from(311206),

    301104: (name: string) => senlin1Status(name).from(311406),

    301105: () => card311306sts('沙海守望·主动出击'),

    301106: () => card311306sts('沙海守望·攻势防御'),

    301107: (name: string) => senlin2Status(name).from(311507),

    301108: () => status('万世的浪涛').heroStatus().icon(STATUS_ICON.AtkUp).roundCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage, STATUS_TYPE.Sign).from(311108)
        .description('角色在本回合中，下次造成的伤害+2。')
        .handle(status => ({ triggers: 'skill-dmg', addDmg: 2, exec: () => status.dispose() })),

    301109: (name: string) => senlin2Status(name).from(311307),

    301111: () => status('金流监督（生效中）').heroStatus().icon(STATUS_ICON.AtkUp)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).roundCnt(1).from(311109)
        .description('本回合中，角色下一次「普通攻击」少花费1个[无色元素骰]，且造成的伤害+1。')
        .handle(status => ({
            triggers: 'skilltype1',
            addDmgType1: 1,
            minusDiceSkill: { skilltype1: [0, 1, 0] },
            exec: () => status.dispose(),
        })),

    301112: () => status('纯水流华（生效中）').heroStatus().icon(STATUS_ICON.AtkUp).useCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage, STATUS_TYPE.Sign).from(311110)
        .description('所附属角色下次造成的伤害+1。')
        .handle(status => ({ triggers: 'skill-dmg', addDmg: 1, exec: () => status.minusUseCnt() })),

    301113: () => status('祭星者之望（生效中）').heroStatus().icon(STATUS_ICON.AtkUp).useCnt(1).maxCnt(2)
        .type(STATUS_TYPE.AddDamage).from(311112)
        .description('每层使所附属角色下次造成的伤害+1。（可叠加，最多叠加到2）')
        .handle(status => ({ triggers: 'skill-dmg', addDmg: status.useCnt, exec: () => status.dispose() })),

    301201: () => shieldHeroStatus('重嶂不移').from(312009),

    301203: () => status('辰砂往生录（生效中）').heroStatus().icon(STATUS_ICON.AtkUp).roundCnt(1)
        .type(STATUS_TYPE.AddDamage, STATUS_TYPE.Sign).from(312012)
        .description('本回合中，角色「普通攻击」造成的伤害+1。')
        .handle(() => ({ addDmgType1: 1 })),

    301204: () => status('指挥的礼帽（生效中）').heroStatus().icon(STATUS_ICON.Buff).useCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(312030)
        .description('【所附属角色下次使用技能或打出「天赋」时：】少花费1个元素骰。；[useCnt]')
        .handle((status, event) => {
            const { isMinusDiceSkill, isMinusDiceTalent } = event;
            const triggers: Trigger[] = [];
            if (isMinusDiceSkill) triggers.push('skill');
            if (isMinusDiceTalent) triggers.push('card');
            return {
                triggers,
                minusDiceSkill: { skill: [0, 0, 1] },
                minusDiceCard: isCdt(isMinusDiceTalent, 1),
                exec: () => status.minusUseCnt(),
            }
        }),

    301205: () => status('诸圣的礼冠（生效中）').heroStatus().icon(STATUS_ICON.Buff).useCnt(1)
        .type(STATUS_TYPE.AddDamage, STATUS_TYPE.Sign).from(312033)
        .description('所附属角色下次造成的伤害或特技伤害+1。')
        .handle((status, { hasDmg }) => ({ triggers: isCdt(hasDmg, ['skill-dmg', 'vehicle']), addDmgCdt: 1, exec: () => status.minusUseCnt() })),

    301206: () => status('失冕的宝冠（生效中）').heroStatus().icon(STATUS_ICON.Debuff)
        .useCnt(1).maxCnt(MAX_USE_COUNT).type(STATUS_TYPE.AddDamage).from(312035)
        .description('每层使所附属角色下次受到的伤害+1。（可叠加，没有上限）')
        .handle(status => ({ triggers: 'getdmg', getDmg: status.useCnt, exec: () => status.dispose() })),

    301207: () => status('谐律异想断章（生效中）').combatStatus().icon(STATUS_ICON.Buff)
        .useCnt(1).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(312039)
        .description('角色使用技能时少花费1个元素骰。')
        .handle((status, event) => ({
            triggers: isCdt(event.isMinusDiceSkill, 'skill'),
            minusDiceSkill: { skill: [0, 0, 1] },
            exec: () => status.dispose(),
        })),

    301208: () => status('宗室面具（生效中）').heroStatus().icon(STATUS_ICON.Buff)
        .roundCnt(1).type(STATUS_TYPE.Round, STATUS_TYPE.Sign, STATUS_TYPE.AddDamage).from(312037)
        .description('本回合内，所附属角色造成的伤害+1。')
        .handle(() => ({ addDmg: 1 })),

    301209: () => status('紫晶的花冠（生效中）').combatStatus().icon(STATUS_ICON.Buff).useCnt(1)
        .roundCnt(1).type(STATUS_TYPE.Round, STATUS_TYPE.Sign, STATUS_TYPE.AddDamage).from(312027)
        .description('本回合内下次我方引发元素反应时伤害额外+2。')
        .handle((status, event) => {
            if (!event.hasDmg) return;
            return { triggers: 'elReaction', addDmgCdt: 2, exec: () => status.minusUseCnt() }
        }),

    301210: () => status('昔日宗室之仪（生效中）').combatStatus().icon(STATUS_ICON.Buff)
        .useCnt(3).type(STATUS_TYPE.AddDamage).from(312041)
        .description('我方角色造成的伤害+1。；[useCnt]')
        .handle(status => ({ triggers: 'skill-dmg', addDmg: 1, exec: () => status.minusUseCnt() })),

    301301: () => shieldHeroStatus('掘进的收获').from(313004),

    301302: () => status('目标').heroStatus().useCnt(1)
        .icon(STATUS_ICON.Debuff).type(STATUS_TYPE.Usage).from(313006)
        .description('【敌方附属有〖crd313006〗的角色切换至前台时：】自身减少1层效果。'),

    301303: () => readySkillStatus('突角龙（生效中）', SKILL_TYPE.Normal, -1,
        ({ cmds }) => cmds.getStatus(301305)).icon('#').from(313008),

    301304: () => shieldHeroStatus('浪船').from(313007),

    301305: () => readySkillStatus('突角龙（生效中）', SKILL_TYPE.Normal, -1).icon('#').from(313008),

    301306: () => status('呀——！').combatStatus().icon('#').iconBg(STATUS_BG_COLOR.Physical)
        .type(STATUS_TYPE.Attack, STATUS_TYPE.Usage).useCnt(1).from(313009)
        .description('【我方打出特技牌时：】若本局游戏我方累计打出了6张【特技牌】，我方出战角色获得3点[护盾]，然后造成3点[物理伤害]。')
        .handle((status, event) => {
            const { playerInfo: { usedVehcileCnt = 0 }, cmds } = event;
            if (usedVehcileCnt > 0) status.setUseCnt(usedVehcileCnt);
            if (usedVehcileCnt < 6) return;
            cmds.getStatus(301307);
            return {
                triggers: ['enter', 'card'],
                damage: 3,
                element: DAMAGE_TYPE.Physical,
                notPreview: true,
                exec: () => status.dispose(),
            }
        }),

    301307: () => shieldHeroStatus('龙伙伴的声援！', 3).from(301306),

    301308: () => status('龙伙伴的鼓舞！').combatStatus().icon(STATUS_ICON.Buff).useCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(313009)
        .description('我方下次打出【特技牌】少花费2个元素骰。')
        .handle((status, event) => ({
            triggers: isCdt(event.isMinusDiceVehicle, 'card'),
            minusDiceCard: 2,
            exec: () => status.minusUseCnt(),
        })),

    302021: () => status('大梦的曲调（生效中）').combatStatus().icon(STATUS_ICON.Buff).useCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(332021)
        .description('【我方下次打出「武器」或「圣遗物」手牌时：】少花费1个元素骰。')
        .handle((status, event) => {
            const { isMinusDiceWeapon, isMinusDiceRelic } = event;
            if (!isMinusDiceWeapon && !isMinusDiceRelic) return;
            return {
                minusDiceCard: 1,
                triggers: 'card',
                exec: () => status.minusUseCnt(),
            }
        }),

    302204: () => status('「清洁工作」（生效中）').combatStatus().icon(STATUS_ICON.AtkUp).useCnt(1).maxCnt(2)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage).from(302203)
        .description('我方出战角色下次造成的伤害+1。；（可叠加，最多叠加到+2）')
        .handle(status => ({ triggers: 'skill-dmg', addDmg: status.useCnt, exec: () => status.dispose() })),

    302205: () => status('沙与梦').heroStatus().useCnt(1)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage).from(322022)
        .description('【对角色打出「天赋」或角色使用技能时：】少花费3个元素骰。；[useCnt]')
        .handle((status, event) => {
            if (status.useCnt <= 0) return;
            const { isMinusDiceSkill, isMinusDiceTalent } = event;
            const triggers: Trigger[] = [];
            if (isMinusDiceSkill) triggers.push('skill');
            if (isMinusDiceTalent) triggers.push('card');
            return {
                triggers,
                minusDiceSkill: { skill: [0, 0, 3] },
                minusDiceCard: isCdt(isMinusDiceTalent, 3),
                exec: () => status.minusUseCnt(),
            }
        }),

    302216: () => status('托皮娅的心意').combatStatus().roundCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).icon('#').from(302214)
        .description('本回合打出手牌后，随机[舍弃]1张牌或抓1张牌。')
        .handle((_, event) => {
            const { isSelfRound, cmds, random } = event;
            const triggers: Trigger[] = ['card'];
            if (isSelfRound) triggers.push('enter');
            return {
                triggers,
                isAddTask: true,
                notPreview: true,
                exec: () => {
                    if (random()) cmds.getCard(1);
                    else cmds.discard({ mode: CMD_MODE.Random });
                }
            }
        }),

    302217: () => status('卢蒂妮的心意').combatStatus().useCnt(2)
        .type(STATUS_TYPE.Attack).icon('#').from(302215)
        .description('【我方角色使用技能后：】受到2点治疗或2点[穿透伤害]。；[useCnt]')
        .handle((status, event) => ({
            triggers: 'after-skill',
            notPreview: true,
            isAddTask: true,
            exec: () => {
                const { cmds, random } = event;
                if (random()) cmds.heal(2);
                else cmds.attack(2, DAMAGE_TYPE.Pierce, { isOppo: false });
                status.minusUseCnt();
            }
        })),

    302219: () => status('希洛娜的心意').combatStatus().useCnt(3)
        .type(STATUS_TYPE.Round).icon('#').from(302216)
        .description('将1张美露莘看好的超棒事件牌加入手牌。；[useCnt]')
        .handle((status, event) => ({
            triggers: 'phase-end',
            isAddTask: true,
            exec: () => {
                status.minusUseCnt();
                event.cmds.getCard(1, {
                    subtype: CARD_SUBTYPE.ElementResonance,
                    cardTag: CARD_TAG.LocalResonance,
                    exclude: [331101, 331201, 331301, 331401, 331501, 331601, 331701, 332015, 332016],
                });
            }
        })),

    302303: () => status('红羽团扇（生效中）').combatStatus().roundCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).icon(STATUS_ICON.Buff).from(323003)
        .description('本回合中，我方执行的下次「切换角色」行动视为「[快速行动]」而非「[战斗行动]」，并且少花费1个元素骰。')
        .handle((status, event) => {
            const { isQuickAction, switchHeroDiceCnt } = event;
            if (switchHeroDiceCnt == 0 && isQuickAction) return;
            return {
                minusDiceHero: 1,
                isQuickAction: true,
                triggers: 'minus-switch',
                exec: () => status.dispose(),
            }
        }),

    303053: () => status('蒸发祝佑·狂浪（生效中）').heroStatus().icon(STATUS_ICON.AtkUp)
        .useCnt(1).type(STATUS_TYPE.AddDamage, STATUS_TYPE.Sign).from(303051)
        .description('所附属角色下次造成的伤害+1。')
        .handle(status => ({ triggers: 'skill-dmg', addDmg: 1, exec: () => status.dispose() })),

    303112: () => status('元素共鸣：粉碎之冰（生效中）').heroStatus().icon(STATUS_ICON.Buff)
        .roundCnt(1).type(STATUS_TYPE.AddDamage, STATUS_TYPE.Sign).from(331102)
        .description('本回合中，我方当前出战角色下一次造成的伤害+2。')
        .handle(status => ({ triggers: 'skill-dmg', addDmg: 2, exec: () => status.dispose() })),

    303132: () => status('元素共鸣：热诚之火（生效中）').heroStatus().icon(STATUS_ICON.Buff)
        .roundCnt(1).type(STATUS_TYPE.AddDamage, STATUS_TYPE.Sign).from(331302)
        .description('本回合中，我方当前出战角色下一次引发[火元素相关反应]时，造成的伤害+3。')
        .handle((status, { skill, hasDmg }) => ({
            addDmgCdt: 3,
            triggers: isCdt(skill?.isHeroSkill && hasDmg, 'elReaction-Pyro'),
            exec: () => status.dispose(),
        })),

    303133: () => status('元素共鸣：迅捷之风（生效中）').combatStatus().icon(STATUS_ICON.Buff)
        .useCnt(1).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(331502)
        .description('【我方下次执行「切换角色」行动时：】少花费1个元素骰。')
        .handle((status, event) => {
            if (event.switchHeroDiceCnt == 0) return;
            return {
                minusDiceHero: 1,
                triggers: 'minus-switch',
                exec: () => status.minusUseCnt(),
            }
        }),

    303134: () => status('元素共鸣：迅捷之风（生效中）').combatStatus().icon(STATUS_ICON.AtkUp)
        .useCnt(1).type(STATUS_TYPE.AddDamage, STATUS_TYPE.Sign).from(331502)
        .description('我方下次触发扩散反应时对目标以外的所有敌方角色造成的伤害+1。')
        .handle((status, event) => ({
            triggers: 'dmg-Swirl',
            addDmgCdt: 1,
            exec: () => event.isSwirlExec && status.minusUseCnt(),
        })),

    303136: () => status('元素共鸣：迅捷之风（生效中）').combatStatus().icon(STATUS_ICON.Buff)
        .useCnt(1).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(331502)
        .description('【我方下次执行「切换角色」行动时：】将此次切换视为「[快速行动]」而非「[战斗行动]」。')
        .handle((status, event) => {
            if (event.isQuickAction) return;
            return {
                isQuickAction: true,
                triggers: 'minus-switch-from',
                exec: () => status.minusUseCnt(),
            }
        }),

    303162: () => status('护盾').name('元素共鸣：坚定之岩（生效中）', 'v5.5.0', 'v1').combatStatus().useCnt(3)
        .type(ver => ver.gte('v5.5.0'), STATUS_TYPE.Shield).icon(STATUS_ICON.Buff, 'v5.5.0', 'v1').from(331602)
        .type(ver => ver.lt('v5.5.0'), STATUS_TYPE.Usage, STATUS_TYPE.Sign)
        .useCnt(1, 'v5.5.0').useCnt(1, 'v1').roundCnt(1, 'v5.5.0').roundCnt(1, 'v1')
        .description('为我方出战角色提供3点[护盾]。')
        .description('【本回合中，我方角色下一次造成[岩元素伤害]后：】如果我方存在提供[护盾]的出战状态，则为一个此类出战状态补充3点[护盾]。', 'v5.5.0', 'v1')
        .handle((status, event, ver) => {
            if (ver.gte('v5.5.0') && !ver.isOffline) return;
            return {
                triggers: 'Geo-dmg',
                isAddTask: true,
                isAfterSkill: true,
                exec: () => {
                    const shieldStatus = event.combatStatus.get(STATUS_TYPE.Shield);
                    if (!shieldStatus) return true;
                    shieldStatus.addUseCnt(3, true);
                    status.minusUseCnt();
                }
            }
        }),

    303172: () => status('元素共鸣：蔓生之草（生效中）').combatStatus().useCnt(1).roundCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage, STATUS_TYPE.Sign).icon(STATUS_ICON.Buff).from(331702)
        .description('本回合中，我方下一次引发元素反应时，造成的伤害+2。')
        .handle((status, event) => ({
            addDmgCdt: 2,
            triggers: isCdt(event.hasDmg, ['elReaction', 'other-elReaction']),
            exec: () => status.minusUseCnt(),
        })),

    303181: () => status('风与自由（生效中）').combatStatus().roundCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).icon(STATUS_ICON.Buff).icon(STATUS_ICON.Special, 'v4.1.0').from(331801)
        .description('【本回合中，我方角色使用技能后：】将下一个我方后台角色切换到场上。')
        .description('【本回合中，轮到我方行动期间有对方角色被击倒时：】本次行动结束后，我方可以再连续行动一次。；[useCnt]', 'v4.1.0')
        .handle((status, event, ver) => {
            if (ver.lt('v4.1.0') && !ver.isOffline) return continuousActionHandle(status, event);
            event.cmds.switchAfter();
            return { triggers: 'after-skill' }
        }),

    303182: () => status('岩与契约（生效中）').combatStatus().useCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).icon(STATUS_ICON.Special).from(331802)
        .description('【下回合行动阶段开始时：】生成3点[万能元素骰]，并抓1张牌。')
        .handle((status, { cmds }) => ({
            triggers: 'phase-start',
            isAddTask: true,
            exec: () => {
                status.minusUseCnt();
                cmds.getDice(3, { element: DICE_COST_TYPE.Omni }).getCard(1);
            },
        })),

    303183: () => status('月与故乡（生效中）').combatStatus().icon(STATUS_ICON.Special).useCnt(1).roundCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(331807)
        .description('【本回合内我方打出下张卡牌后：】在下个回合开始时，创建1张所打出的卡牌加入手牌。')
        .handle((status, event) => ({
            triggers: 'card',
            exec: () => {
                event.cmds.getStatus(303184);
                status.minusUseCnt();
            }
        })),

    303184: () => status('月与故乡（生效中）').combatStatus().icon(STATUS_ICON.Special).useCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(331807)
        .description('【行动阶段开始时：】创建所记录的卡牌加入手牌。')
        .handle((status, event) => ({
            triggers: ['phase-start', 'enter'],
            exec: () => {
                const { cmds, playerInfo: { usedCardIds }, trigger } = event;
                if (trigger == 'enter') {
                    status.variables.card = usedCardIds.at(-1)!;
                    return;
                }
                cmds.getCard(1, { card: status.variables.card });
                status.minusUseCnt();
            }
        })),

    303202: () => status('换班时间（生效中）').combatStatus().useCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).icon(STATUS_ICON.Buff).from(332002)
        .description('【我方下次执行「切换角色」行动时：】少花费1个元素骰。')
        .handle((status, event) => {
            if (event.switchHeroDiceCnt == 0) return;
            return {
                minusDiceHero: 1,
                triggers: 'minus-switch',
                exec: () => status.minusUseCnt()
            }
        }),

    303205: () => coolDownStatus('本大爷还没有输！', 332005),

    303206: () => status('交给我吧！（生效中）').combatStatus().useCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).icon(STATUS_ICON.Special).from(332006)
        .description('【我方下次执行「切换角色」行动时：】将此次切换视为「[快速行动]」而非「[战斗行动]」。')
        .handle((status, event) => {
            if (event.isQuickAction) return;
            return {
                isQuickAction: true,
                triggers: 'minus-switch-from',
                exec: () => status.minusUseCnt(),
            }
        }),

    303207: () => status('鹤归之时（生效中）').combatStatus().useCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).icon(STATUS_ICON.Special).from(332007)
        .description('【我方下一次使用技能后：】将下一个我方后台角色切换到场上。')
        .handle((status, { cmds }) => (cmds.switchAfter(), { triggers: 'after-skill', exec: () => status.minusUseCnt() })),

    303216: () => card332016sts(ELEMENT_TYPE.Cryo),

    303217: () => card332016sts(ELEMENT_TYPE.Hydro),

    303218: () => card332016sts(ELEMENT_TYPE.Pyro),

    303219: () => card332016sts(ELEMENT_TYPE.Electro),

    303220: () => status('重攻击（生效中）').heroStatus().roundCnt(1)
        .type(STATUS_TYPE.AddDamage, STATUS_TYPE.Sign).icon(STATUS_ICON.Special).from(332018)
        .description('本回合中，当前我方出战角色下次「普通攻击」造成的伤害+1。；【此次「普通攻击」为[重击]时：】伤害额外+1。')
        .handle((status, event) => ({
            addDmgType1: 1,
            addDmgCdt: isCdt(event?.isChargedAtk, 1),
            triggers: 'skilltype1',
            exec: () => status.dispose(),
        })),

    303222: () => status('藏锋何处（生效中）').combatStatus().roundCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).icon(STATUS_ICON.Buff).from(332022)
        .description('【本回合中，我方下一次打出「武器」手牌时：】少花费2个元素骰。')
        .handle((status, event) => {
            if (!event.isMinusDiceWeapon) return;
            return {
                triggers: 'card',
                minusDiceCard: 2,
                exec: () => status.dispose(),
            }
        }),

    303223: () => status('拳力斗技！（生效中）').combatStatus().useCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).icon(STATUS_ICON.Special).from(332023)
        .description('【本回合中，一位牌手先宣布结束时：】未宣布结束的牌手抓2张牌。')
        .handle((status, event) => {
            const { phase, cmds } = event;
            cmds.getCard(2, { isOppo: phase > PHASE.ACTION });
            return {
                triggers: 'any-end-phase',
                isAddTask: true,
                exec: () => status.minusUseCnt(),
            }
        }),

    303224: () => card332024sts(2),

    303225: () => status('野猪公主（生效中）').combatStatus().useCnt(2).roundCnt(1)
        .type(STATUS_TYPE.Usage).icon(STATUS_ICON.Buff).from(332025)
        .description('【本回合中，我方每有一张装备在角色身上的「装备牌」被弃置时：】获得1个[万能元素骰]。；[useCnt]；（角色被击倒时弃置装备牌，或者覆盖装备「武器」「圣遗物」或「特技」，都可以触发此效果）')
        .description('【本回合中，我方每有一张装备在角色身上的「装备牌」被弃置时：】获得1个[万能元素骰]。；[useCnt]；（角色被击倒时弃置装备牌，或者覆盖装备「武器」或「圣遗物」，都可以触发此效果）', 'v5.0.0')
        .handle((status, event) => ({
            triggers: 'slot-destroy',
            isAddTask: true,
            exec: () => {
                status.minusUseCnt();
                event.cmds.getDice(1, { element: DICE_COST_TYPE.Omni });
            }
        })),

    303226: () => status('坍陷与契机（生效中）').combatStatus().roundCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).icon(STATUS_ICON.DebuffCostSwitch).from(332026)
        .description('【本回合中，双方牌手进行「切换角色」行动时：】需要额外花费1个元素骰。')
        .handle(() => ({ triggers: 'add-switch', addDiceHero: 1 })),

    303227: () => status('四叶印').heroStatus()
        .type(STATUS_TYPE.Round, STATUS_TYPE.Sign).icon(STATUS_ICON.Special).from(332027)
        .description('【结束阶段：】切换到所附属角色。')
        .handle((_, { cmds, hidx }) => (cmds.switchTo(hidx), { triggers: 'phase-end' })),

    303228: () => status('机关铸成之链（生效中）').heroStatus().useCnt(0)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Accumulate).icon(STATUS_ICON.Special).from(332028)
        .description('【所附属角色每次受到伤害或治疗后：】累积1点「备战度」（最多累积2点）。；【我方打出原本费用不多于「备战度」的「武器」或「圣遗物」时:】移除此状态，以免费打出该牌。')
        .handle((status, event) => {
            const { hcard, trigger, isMinusDiceWeapon, isMinusDiceRelic } = event;
            const isMinus = (isMinusDiceWeapon || isMinusDiceRelic) && hcard && status.useCnt >= hcard.rawDiceCost;
            const triggers: Trigger[] = [];
            if (status.useCnt < 2) triggers.push('getdmg', 'heal');
            if (isMinus) triggers.push('card');
            return {
                triggers,
                minusDiceCard: isCdt(isMinus, status.useCnt),
                isAddTask: trigger != 'card',
                exec: () => {
                    if (trigger == 'getdmg' || trigger == 'heal') status.addUseCnt();
                    else if (trigger == 'card') status.dispose();
                }
            }
        }),

    303229: () => status('净觉花（生效中）').combatStatus().roundCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).icon(STATUS_ICON.Buff).from(332029)
        .description('【本回合中，我方下次打出支援牌时：】少花费1个元素骰。')
        .handle((status, event) => {
            const { hcard, isMinusDiceCard } = event;
            if (!isMinusDiceCard || hcard?.type != CARD_TYPE.Support) return;
            return { triggers: 'card', minusDiceCard: 1, exec: () => status.dispose() }
        }),

    303231: () => coolDownStatus('海底宝藏', 303230).heroStatus().description('本回合此角色不会再受到来自「【crd303230】」的治疗。'),

    303232: () => card332024sts(1),

    303236: () => status('「看到那小子挣钱…」（生效中）').combatStatus().useCnt(3).useCnt(0, 'v6.3.0').roundCnt(1)
        .type(STATUS_TYPE.Usage).type(ver => ver.lt('v6.3.0'), STATUS_TYPE.Accumulate)
        .icon(STATUS_ICON.Special).from(332036)
        .description('本回合中，对方每获得1个元素骰，如果你未宣布回合结束，则你生成1个[万能元素骰]\\；否则，生成1点【sts203】。；[useCnt]')
        .description('【本回合中，每当对方获得2个元素骰时：】你获得1个[万能元素骰]。（此效果提供的元素骰除外）', 'v6.3.0')
        .handle((status, event, ver) => {
            const { source, cmds, phase } = event;
            if (ver.lt('v6.3.0')) {
                if (status.useCnt == 1) cmds.getDice(1, { element: DICE_COST_TYPE.Omni });
                return {
                    triggers: isCdt(source != status.id, 'getdice-oppo'),
                    isAddTask: true,
                    exec: () => status.addUseCntMod(2),
                }
            }
            if (phase == PHASE.ACTION_END) cmds.getStatus(203);
            else cmds.getDice(1, { element: DICE_COST_TYPE.Omni });
            return { triggers: 'getdice-oppo', exec: () => status.minusUseCnt() }
        }),

    303237: () => status('噔噔！（生效中）').combatStatus().useCnt(1)
        .type(STATUS_TYPE.Round, STATUS_TYPE.Sign).icon(STATUS_ICON.Special).from(332037)
        .description('【结束阶段：】抓1张牌。；[useCnt]')
        .handle((status, { cmds }) => ({
            triggers: 'phase-end',
            isAddTask: true,
            exec: () => {
                status.minusUseCnt();
                cmds.getCard(1);
            },
        })),

    303238: () => status('燃素充盈（生效中）').combatStatus().roundCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).icon(STATUS_ICON.Buff).from(332042)
        .description('【本回合我方角色下次消耗「夜魂值」后：】该角色获得1点「夜魂值」。')
        .handle((status, event) => {
            const { sourceHidx, cmds } = event;
            if (sourceHidx == -1 || status.roundCnt <= 0) return;
            return {
                triggers: 'consumeNightSoul',
                isAddTask: true,
                exec: () => {
                    cmds.getNightSoul(1, sourceHidx);
                    status.dispose();
                }
            }
        }),

    303239: () => status('困困冥想术（生效中）').combatStatus().useCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).icon(STATUS_ICON.Buff).from(332045)
        .description('我方下次打出不属于初始卡组的牌少花费2个元素骰。')
        .handle((status, event) => {
            const { hcard, playerInfo: { initCardIds }, isMinusDiceCard } = event;
            if (!hcard || initCardIds.includes(hcard.id) || !isMinusDiceCard) return;
            return { triggers: 'card', minusDiceCard: 2, exec: () => status.minusUseCnt() }
        }),

    303240: () => status('还魂诗').heroStatus().addCnt(0).useCnt(1).roundCnt(1)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.NonDefeat).icon('#').from(331806)
        .description('【本回合内，所附属角色被击倒时：】如可能，消耗等同于此牌「重燃」的元素骰，使角色[免于被击倒]，并治疗该角色到1点生命值。然后此牌「重燃」+1。')
        .handle((status, event) => {
            const { hidx, cmds, dicesCnt } = event;
            status.variables[STATUS_TYPE.NonDefeat] = +(dicesCnt >= status.useCnt);
            cmds.revive(1, hidx).consumeDice(status.useCnt);
            return { triggers: 'will-killed', exec: () => status.addUseCnt(true) }
        }),

    303241: () => status('健身的成果（生效中）').heroStatus().useCnt(2)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage).from(332048)
        .description('【我方其他角色[准备技能]时：】所选角色下次「元素战技」少花费1个元素骰。（至多触发2次，不可叠加）')
        .handle((status, event) => {
            const { hidx, sourceHidx, cmds } = event;
            if (hidx == sourceHidx) return;
            cmds.getStatus(303242, { hidxs: hidx });
            return { triggers: 'ready-skill', exec: () => status.minusUseCnt() }
        }),

    303242: () => status('健身的成果（生效中）').heroStatus().useCnt(1).maxCnt(2)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage).from(303241)
        .description('该角色下次元素战技少花费1个元素骰。（不可叠加）')
        .handle((status, event) => ({
            triggers: isCdt(event.isMinusDiceSkill, 'skilltype2'),
            minusDiceSkill: { skilltype2: [0, 0, 1] },
            exec: () => status.minusUseCnt(),
        })),

    303243: () => status('很棒，哥们。（生效中）').combatStatus().roundCnt(1)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(332050)
        .description('下次使用「特技」牌后，生成1个[万能元素骰]。')
        .handle((status, event) => {
            const { hcard, cmds } = event;
            if (!hcard?.hasSubtype(CARD_SUBTYPE.Vehicle)) return;
            cmds.getDice(1, { element: DICE_COST_TYPE.Omni });
            return { triggers: 'card', exec: () => status.dispose() }
        }),

    303244: () => status('收获时间（生效中）').combatStatus().useCnt(1).maxCnt(2)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Round).from(332049)
        .description('【结束阶段：】生成一张【crd332049】，随机置入我方牌组。（可叠加，最多叠加到2）')
        .handle((status, { cmds }) => ({
            triggers: 'phase-end',
            isAddTask: true,
            exec: () => {
                cmds.addCard(status.useCnt, 332049);
                status.dispose();
            },
        })),

    303247: () => status('拯救世界的计划（生效中）').combatStatus().useCnt(0)
        .type(STATUS_TYPE.Accumulate, STATUS_TYPE.Usage).icon(STATUS_ICON.Special).from(332058)
        .description('下回合结束阶段时，双方出战角色生命值变为5。')
        .handle((status, event) => ({
            triggers: 'phase-end',
            isAddTask: status.useCnt == 1,
            exec: () => {
                if (status.addUseCnt() < 2) return;
                const { hero, eDmgedHero } = event;
                hero.hp = 5;
                eDmgedHero.hp = 5;
                status.dispose();
            }
        })),

    303248: () => status('科研的动力（生效中）').combatStatus().from(332064)
        .useCnt(3).type(STATUS_TYPE.Usage).icon(STATUS_ICON.Special)
        .description('我方打出[当前元素骰费用]大于等于3的卡牌后，生成1个随机基础元素骰。；[useCnt]')
        .handle((status, event) => {
            const { hcard, cmds } = event;
            if (!hcard || hcard.currDiceCost < 3) return;
            cmds.getDice(1, { mode: CMD_MODE.Random });
            return { triggers: 'card', exec: () => status.minusUseCnt() }
        }),

    303249: () => status('小小灵蕈大幻戏（生效中）').heroStatus().icon(STATUS_ICON.AtkUp).from(332063)
        .description('所附属角色造成的伤害+1。（不可叠加）').type(STATUS_TYPE.AddDamage, STATUS_TYPE.Sign)
        .handle(() => ({ addDmg: 1 })),

    303250: () => status('齐聚共饮（生效中）').combatStatus().icon(STATUS_ICON.Buff).from(332066)
        .description('【下个回合开始时：】抓2张牌，随机生成2个随机元素骰。').type(STATUS_TYPE.Sign, STATUS_TYPE.Usage)
        .handle((status, event) => {
            event.cmds.getCard(2).getDice(2, { mode: CMD_MODE.Random });
            return { triggers: 'phase-start', exec: () => status.dispose() }
        }),

    303300: () => status('饱腹').heroStatus().roundCnt(1)
        .icon(STATUS_ICON.Food).type(STATUS_TYPE.Round, STATUS_TYPE.Sign)
        .description('本回合无法食用更多的「料理」。'),

    303301: () => status('绝云锅巴（生效中）').heroStatus().roundCnt(1)
        .icon(STATUS_ICON.AtkUp).type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage, STATUS_TYPE.Sign).from(333001)
        .description('本回合中，目标角色下一次「普通攻击」造成的伤害+1。')
        .handle(status => ({
            addDmgType1: 1,
            triggers: 'skilltype1',
            exec: () => status.dispose(),
        })),

    303302: () => status('仙跳墙（生效中）').heroStatus().roundCnt(1)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage, STATUS_TYPE.Sign).from(333002)
        .description('本回合中，目标角色下一次「元素爆发」造成的伤害+3。')
        .handle((status, { hasDmg }) => ({ addDmgType3: 3, triggers: isCdt(hasDmg, 'skilltype3'), exec: () => status.dispose() })),

    303303: () => status('莲花酥（生效中）').heroStatus().useCnt(1).roundCnt(1)
        .type(STATUS_TYPE.Barrier, STATUS_TYPE.Sign).from(333003)
        .description('本回合中，目标角色下次受到的伤害-3。').barrierCnt(3),

    303304: () => status('北地烟熏鸡（生效中）').heroStatus().roundCnt(1)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(333004)
        .description('本回合中，目标角色下一次「普通攻击」少花费1个[无色元素骰]。')
        .handle((status, event) => ({
            triggers: isCdt(event.isMinusDiceSkill, 'skilltype1'),
            minusDiceSkill: { skilltype1: [0, 1, 0] },
            exec: () => status.dispose(),
        })),

    303305: () => status('烤蘑菇披萨（生效中）').heroStatus().useCnt(2)
        .icon(STATUS_ICON.Heal).type(STATUS_TYPE.Round).from(333007)
        .description('两回合内结束阶段再治疗此角色1点。')
        .handle((status, { hidx, cmds }) => ({
            triggers: 'phase-end',
            exec: () => {
                status.minusUseCnt();
                cmds.heal(1, { hidxs: hidx });
            },
        })),

    303306: () => status('兽肉薄荷卷（生效中）').heroStatus().useCnt(3).useCnt(-1, 'v3.4.0').roundCnt(1)
        .type(STATUS_TYPE.Usage).type(ver => ver.lt('v3.4.0') && !ver.isOffline, STATUS_TYPE.Sign)
        .icon(STATUS_ICON.Buff).from(333008)
        .description('本回合中，该角色「普通攻击」少花费1个[无色元素骰]。；[useCnt]')
        .description('本回合中，该角色「普通攻击」少花费1个[无色元素骰]。', 'v3.4.0')
        .handle((status, event, ver) => ({
            triggers: isCdt(event.isMinusDiceSkill, 'skilltype1'),
            minusDiceSkill: { skilltype1: [0, 1, 0] },
            exec: () => { (ver.gte('v3.4.0') || ver.isOffline) && status.minusUseCnt() },
        })),

    303307: () => status('复苏冷却中').combatStatus().roundCnt(1)
        .icon(STATUS_ICON.Food).type(STATUS_TYPE.Round, STATUS_TYPE.Sign)
        .description('本回合无法通过「料理」复苏角色。'),

    303308: () => status('刺身拼盘（生效中）').heroStatus().roundCnt(1)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage, STATUS_TYPE.Sign).from(333010)
        .description('本回合中，该角色「普通攻击」造成的伤害+1。')
        .handle(() => ({ addDmgType1: 1 })),

    303309: () => status('唐杜尔烤鸡（生效中）').heroStatus().roundCnt(1)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage, STATUS_TYPE.Sign).from(333011)
        .description('本回合中，所附属角色下一次「元素战技」造成的伤害+2。')
        .handle((status, { hasDmg }) => ({ addDmgType2: 2, triggers: isCdt(hasDmg, 'skilltype2'), exec: () => status.dispose() })),

    303310: () => status('黄油蟹蟹（生效中）').heroStatus().useCnt(1).roundCnt(1)
        .type(STATUS_TYPE.Barrier, STATUS_TYPE.Sign).from(333012)
        .description('本回合中，所附属角色下次受到伤害-2。').barrierCnt(2),

    303311: () => status('炸鱼薯条（生效中）').heroStatus().roundCnt(1)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(333013)
        .description('本回合中，所附属角色下次使用技能时少花费1个元素骰。')
        .handle((status, event) => ({
            triggers: isCdt(event.isMinusDiceSkill, 'skill'),
            minusDiceSkill: { skill: [0, 0, 1] },
            exec: () => status.dispose(),
        })),

    303312: () => status('松茸酿肉卷（生效中）').heroStatus().useCnt(3)
        .icon(STATUS_ICON.Heal).type(STATUS_TYPE.Round).from(333014)
        .description('【结束阶段：】治疗该角色1点。；[useCnt]')
        .handle((status, { hidx, cmds }) => ({
            triggers: 'phase-end',
            exec: () => {
                status.minusUseCnt();
                cmds.heal(1, { hidxs: hidx });
            },
        })),

    303313: () => status('缤纷马卡龙（生效中）').heroStatus().useCnt(3)
        .icon(STATUS_ICON.Heal).type(STATUS_TYPE.Attack).from(333015)
        .description('【所附属角色受到伤害后：】治疗该角色1点。；[useCnt]')
        .handle((status, { hidx = -1 }) => ({
            heal: 1,
            hidxs: hidx,
            triggers: 'getdmg',
            exec: () => status.minusUseCnt(),
        })),

    303314: () => status('龙龙饼干（生效中）').heroStatus().roundCnt(1)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(333016)
        .description('本回合中，所附属角色下一次使用「特技」少花费1个元素骰。')
        .handle((status, event) => ({
            triggers: isCdt(event.isMinusDiceSkill, 'vehicle'),
            minusDiceSkill: { skilltype5: [0, 0, 1] },
            exec: () => status.dispose(),
        })),

    303315: () => status('咚咚嘭嘭（生效中）').heroStatus().useCnt(3)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage).from(333018)
        .description('名称不存在于初始牌组中牌加入我方手牌时，所附属角色治疗自身1点。；[useCnt]')
        .description('我方打出支援牌时，所附属角色治疗自身1点。；[useCnt]', 'v5')
        .handle((status, event, ver) => {
            const { hero, playerInfo: { initCardIds }, hidx, hcard, cmds } = event;
            const notCard = !hcard || (ver.isOffline ? hcard.type != CARD_TYPE.Support : initCardIds.includes(hcard?.id))
            if (notCard || !hero.isHurt) return;
            cmds.heal(1, { hidxs: hidx });
            return { triggers: ver.isOffline ? 'card' : 'getcard', exec: () => status.minusUseCnt() }
        }),

    303317: () => status('奇瑰之汤·助佑（生效中）').heroStatus().roundCnt(1)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Round, STATUS_TYPE.Usage, STATUS_TYPE.Sign).from(333022)
        .description('本回合中，该角色下次使用技能时少花费2个元素骰。')
        .handle((status, event) => ({
            triggers: isCdt(event.isMinusDiceSkill, 'skill'),
            minusDiceSkill: { skill: [0, 0, 2] },
            exec: () => status.dispose(),
        })),

    303318: () => status('奇瑰之汤·激愤（生效中）').heroStatus().useCnt(2).useCnt(1, 'v6.5.0').roundCnt(1)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.AddDamage).type(ver => ver.lt('v6.5.0'), STATUS_TYPE.Sign).from(333023)
        .description('本回合中，目标角色下次造成的伤害+1。；[useCnt]')
        .description('本回合中，该角色下一次造成的伤害+2。', 'v6.5.0')
        .handle((status, _, ver) => ({ addDmg: ver.lt('v6.5.0') ? 2 : 1, triggers: 'skill', exec: () => status.minusUseCnt() })),

    303319: () => status('奇瑰之汤·宁静（生效中）').heroStatus().useCnt(1).roundCnt(1)
        .type(STATUS_TYPE.Barrier, STATUS_TYPE.Sign).icon(STATUS_ICON.Buff).from(333024)
        .description('本回合中，该角色下次受到的伤害-2。').barrierCnt(2),

    303320: () => status('奇瑰之汤·安神（生效中）').heroStatus().useCnt(3).roundCnt(1)
        .type(STATUS_TYPE.Barrier).icon(STATUS_ICON.Buff).from(333025)
        .description('本回合中，该我方角色受到的伤害-1。；[useCnt]'),

    303321: () => status('纵声欢唱（生效中）').combatStatus().useCnt(2)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage).from(333027)
        .description('下次切换角色少花费1个[无色元素骰]。')
        .handle((status, event) => {
            if (event.switchHeroDiceCnt == 0) return;
            return { minusDiceHero: 1, triggers: 'minus-switch', exec: () => status.minusUseCnt() }
        }),

    303322: () => status('丰稔之赐（生效中）').heroStatus().useCnt(2)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage).from(333028)
        .description('【该角色[准备技能]时：】治疗自身1点。；[useCnt]')
        .handle((status, event) => {
            const { hidx, sourceHidx, cmds, hero } = event;
            if (hidx != sourceHidx || !hero.isHurt) return;
            cmds.heal(1, { hidxs: hidx });
            return { triggers: 'ready-skill', exec: () => status.minusUseCnt() }
        }),

    303323: () => status('沉玉茶露（生效中）').heroStatus().useCnt(2)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage, STATUS_TYPE.Round).from(333029)
        .description('我方下2次[冒险]或结束阶段时，治疗所附属角色1点。')
        .handle((status, event) => ({
            triggers: ['adventure', 'phase-end'],
            isAddTask: true,
            exec: () => {
                const { cmds, hidx, hero } = event;
                if (!hero.isHurt) return true;
                cmds.heal(1, { hidxs: hidx });
                status.minusUseCnt();
            }
        })),

    303324: () => status('白灵果派（生效中）').heroStatus().useCnt(2).roundCnt(1)
        .icon(STATUS_ICON.Buff).type(STATUS_TYPE.Usage, STATUS_TYPE.Round).from(333031)
        .description('本回合所附属角色使用技能少花费2个元素骰。；[useCnt]')
        .handle((status, event) => ({
            triggers: isCdt(event.isMinusDiceSkill, 'skill'),
            minusDiceSkill: { skill: [0, 0, 2] },
            exec: () => status.minusUseCnt(),
        })),

    330016: () => status('统一盟誓').combatStatus().icon('#').from(330015)
        .type(STATUS_TYPE.Usage, STATUS_TYPE.AddDamage).type(ver => ver.lt('v7.3.0'), STATUS_TYPE.Sign)
        .description('【投掷阶段：】总是投出3个[万能元素骰]。；【我方引发元素反应时：】造成的伤害+1。（每回合3次）；【我方引发元素反应后：】治疗我方受伤最多角色1点。（每回合3次）')
        .description('【投掷阶段：】总是投出3个[万能元素骰]。；【我方引发元素反应时：】造成的伤害+1。；【我方引发元素反应后：】治疗我方受伤最多角色1点。', 'v7.3.0')
        .useCnt(3).useCnt(0, 'v7.3.0').resetUseCnt().handle((status, event, ver) => {
            const { trigger, cmds, heros } = event;
            if (ver.gte('v7.3.0') && status.useCnt <= 0) return;
            if (trigger == 'elReaction' && heros.hasHurt) cmds.heal(1, { hidxs: heros.getMaxHurtHidxs() });
            return {
                triggers: ['phase-dice', 'elReaction'],
                diceEl: DICE_COST_TYPE.Omni,
                cnt: 3,
                addDmgCdt: 1,
                exec: () => ver.gte('v7.3.0') && status.minusUseCnt(),
            }
        }),

};

export const statusesTotal = (version: Version = VERSION[0]) => {
    if (version == 'vlatest') version = VERSION[0];
    const statuses: Status[] = [];
    for (const id in allStatuses) {
        const statusBuilder = allStatuses[id]();
        if (statusBuilder.isOnlyExplain) continue;
        statuses.push(statusBuilder.version(version).id(+id).done());
    }
    return statuses;
}

export const newStatus = (version?: Version, options: { diff?: Record<number, Version>, dict?: Record<number, number> } = {}) => {
    return (id: number, ...args: any) => {
        try {
            const { diff = {}, dict = {} } = options;
            const dversion = diff[getDerivantParentId(id, dict)] ?? diff[getHidById(id)] ?? diff[id] ?? version;
            return allStatuses[id]?.(...args).id(id).version(dversion).done() ?? NULL_STATUS();
        } catch (e) {
            throw new Error(`not found status id: ${id}, ${e}`);
        }
    }
}