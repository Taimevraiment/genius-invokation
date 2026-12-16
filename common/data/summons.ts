
import { Summon, Trigger } from "../../typing";
import { CMD_MODE, DAMAGE_TYPE, ELEMENT_TYPE, ElementType, SKILL_TYPE, SUMMON_TAG, VERSION, Version } from "../constant/enum.js";
import { MAX_USE_COUNT } from "../constant/gameOption.js";
import { STATUS_ICON } from "../constant/UIconst.js";
import { getDerivantParentId, getHidById } from "../utils/gameUtil.js";
import { isCdt } from "../utils/utils.js";
import { summon } from "./builder/summonBuilder.js";

const crd12702summon = () => {
    return summon('增殖生命体').useCnt(1).damage(1)
        .description('{defaultAtk。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/5c6f5f310243aea5eff849b26dd80269_2475050287145431617.png');
}

const hero2206summon = () => {
    return summon('半幻人').useCnt(2).damage(1)
        .description('{defaultAtk。；【此卡牌被弃置时：】治疗我方【hro】2点。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/10/21/258999284/1906bcb36b9dc5833a487e1107e7c6b2_809703029653444517.png')
        .handle((summon, event) => ({
            triggers: ['destroy', 'phase-end'],
            exec: cmds => {
                const { trigger, heros } = event;
                if (trigger == 'destroy') return cmds.heal(2, { hidxs: heros.get(summon.id)?.hidx });
                if (trigger == 'phase-end') return summon.phaseEndAtk(cmds);
            }
        }));
}

const allSummons: Record<number, (...args: any) => ReturnType<typeof summon>> = {

    115: () => summon('燃烧烈焰').useCnt(1).maxUse(2).damage(1).pyro().description('{defaultAtk。}')
        .src('https://patchwiki.biligame.com/images/ys/8/8b/2nnf0b70wnuaw0yn45i9db61l6dwg9x.png'),

    205: () => summon('雷暴云').useCnt(1).maxUse(MAX_USE_COUNT).damage(2).electro()
        .description('{defaultAtk。}；【自身入场或可用次数增加时：】赋予敌方随机1张手牌【sts204】。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/05b4b00e37213ee98813a4be67352327_4154918409935579035.png')
        .handle((summon, event) => ({
            triggers: ['phase-end', 'enter', 'usecnt-add'],
            exec: cmds => {
                const { trigger } = event;
                if (trigger == 'phase-end') return summon.phaseEndAtk(cmds);
                cmds.getStatus(204, { isOppo: true });
            }
        })),

    212: () => summon('月笼').useCnt(2).damage(1).geo()
        .description('{defaultAtk。}；【此牌效果量累计到3时：】立刻造成3点[岩元素伤害]，然后将此牌的效果量改为1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/09/23/258999284/608c8d156b641a5e7de9bdd82659af05_4109359333932692198.png')
        .handle((summon, event) => {
            const { trigger, hcard } = event;
            if (trigger == 'phase-end') return { triggers: trigger, exec: cmds => summon.phaseEndAtk(cmds) }
            if (hcard?.id != 211 || summon.damage < 2) return;
            return {
                triggers: 'card',
                exec: cmds => {
                    cmds.attack(3);
                    summon.damage = 1;
                }
            }
        }),

    111011: () => summon('冰灵珠').useCnt(2).damage(1).pdmg(1)
        .description('{defaultAtk，对所有后台敌人造成1点[穿透伤害]。}')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/07c346ef7197c24c76a25d3b47ed5e66_3626039813983519562.png'),

    111023: () => summon('酒雾领域').useCnt(2).damage(1).heal(2)
        .description('{defaultAtk，治疗我方出战角色{shield}点。}')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/a8a7cc75353c6df3921b63e42f46fe7d_3484731987232379289.png'),

    111051: () => summon('霜见雪关扉').useCnt(2).damage(2).description('{defaultAtk。}')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/0e04dc93febea28566d127704a0eef5c_8035762422701723644.png'),

    111062: () => summon('光降之剑').maxUse(MAX_USE_COUNT).damage(4).damage(3, 'v6.5.0').damage(2, 'v3.8.0').physical().collection().plus().roundEnd()
        .description('【〖hro〗使用「普通攻击」或「元素战技」时：】此卡牌累积2点「能量层数」，但是【hro1106】不会获得[充能]。；【结束阶段：】弃置此牌。{dealDmg}\\；每有1点「能量层数」，都使次伤害+1。（影响此牌「[可用次数]」的效果会作用于「能量层数」。）')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/02/04/12109492/a475346a830d9b62d189dc9267b35a7a_4963009310206732642.png')
        .handle((summon, event) => {
            const { heros, talent, trigger } = event;
            const hero = heros.get(summon.id);
            if (['enter', 'destroy'].includes(trigger)) {
                hero?.skills.forEach(skill => {
                    if (skill.type == SKILL_TYPE.Normal || skill.type == SKILL_TYPE.Elemental) {
                        skill.cost[2].cnt = trigger == 'enter' ? -1 : 0;
                    }
                });
                return;
            }
            return {
                triggers: ['phase-end', 'skilltype1', 'skilltype2'],
                isNotAddTask: trigger != 'phase-end',
                exec: cmds => {
                    if (trigger == 'phase-end') cmds.attack(summon.damage + summon.useCnt);
                    else if (hero?.isFront) summon.addUseCnt(!!talent && trigger == 'skilltype2' ? 3 : 2);
                },
            }
        }),

    111073: () => summon('箓灵').useCnt(2).damage(1)
        .description('{defaultAtk。}；【召唤物在场时：】敌方角色受到的[冰元素伤害]和[物理伤害]+1。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/17/183046623/7deee3f26916cf28fd145b110f81d852_4270139379454156566.png')
        .handle((_, event) => ({
            addDmgCdt: 1,
            isNotAddTask: event.trigger != 'phase-end',
            triggers: ['Cryo-getdmg-oppo', 'Physical-getdmg-oppo', 'phase-end'],
            isOnlyPhaseEnd: true,
        })),

    111081: () => summon('寒病鬼差').useCnt(3).perCnt(1).perCnt(0, 'v4.7.0').damage(1)
        .description('{defaultAtk。}；【此召唤物在场时，〖hro〗使用「普通攻击」后：】治疗受伤最多的我方角色1点\\；【每回合1次：】再治疗我方出战角色1点。')
        .description('{defaultAtk。}；【此召唤物在场时，〖hro〗使用「普通攻击」后：】治疗受伤最多的我方角色1点。', 'v4.7.0')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/08/16/12109492/f9ea7576630eb5a8c46aae9ea8f61c7b_317750933065064305.png')
        .handle((summon, event, ver) => {
            const { heros, hero, trigger, tround = 0 } = event;
            const triggers: Trigger[] = ['phase-end'];
            const hidxs = heros.getMaxHurtHidxs();
            const isHeal = hero.id == getHidById(summon.id) && trigger == 'after-skilltype1' && hidxs.length > 0;
            const hasTround = (ver.gte('v4.7.0') || ver.isOffline) && trigger == 'after-skilltype1' && tround == 0 && summon.perCnt > 0 && hero.isHurt;
            if (isHeal) triggers.push('after-skilltype1');
            return {
                triggers,
                tround: isCdt(hasTround, 1),
                exec: cmds => {
                    if (tround == 1) {
                        summon.minusPerCnt();
                        return cmds.heal(1);
                    }
                    if (trigger == 'after-skilltype1') return cmds.heal(1, { hidxs });
                    if (trigger == 'phase-end') summon.phaseEndAtk(cmds);
                },
            }
        }),

    111093: () => summon('饰梦天球').useCnt(2).damage(1)
        .description('{defaultAtk。如果【sts111092】在场，则使其累积1枚「晚星」。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/12/258999284/1b86f1cb97411b77d51cc22bb5622ff7_2462971599599504312.png')
        .handle((summon, event) => ({
            triggers: 'phase-end',
            exec: cmds => {
                summon.phaseEndAtk(cmds);
                event.combatStatus.get(111092)?.addUseCnt();
            }
        })),

    111102: () => summon('临事场域').useCnt(2).damage(1).heal(1)
        .description('{defaultAtk，治疗我方出战角色{shield}点。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/a4249ebb8a68e2843cdd2fa78937912c_2796631322062911422.png'),

    111132: () => summon('极寒的冰枪').useCnt(2).damage(1)
        .description('{defaultAtk，生成2层【sts111131】。}')
        .description('{defaultAtk，生成1层【sts111131】。}', 'v5.3.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/11/17/258999284/722c71c78b82483790cadd1b0f620f83_4380247943885927570.png')
        .handle((summon, _, ver) => ({
            triggers: 'phase-end',
            exec: cmds => summon.phaseEndAtk(cmds).getStatus([[111131, isCdt(ver.lt('v5.3.0'), 1)]]),
        })),

    111151: () => summon('厨艺机关·低温冷藏模式').useCnt(2).damage(1)
        .description('{defaultAtk。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/6036432e36226ad491e4c46c7e8eb20a_8935428837111338396.png')
        .handle((summon, event) => {
            const { trigger, talent, source } = event;
            if (trigger == 'phase-end') return { triggers: trigger, exec: cmds => summon.phaseEndAtk(cmds) }
            if (source != talent?.id) return;
            return { triggers: 'trigger', exec: cmds => cmds.attack() }
        }),

    112011: () => summon('歌声之环').useCnt(2).heal(1)
        .description('【结束阶段：】治疗所有我方角色{shield}点，然后对我方出战角色[附着水元素]。；[useCnt]')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/d406a937bb6794a26ac46bf1fc9cfe3b_7906063991052689263.png')
        .handle((summon, event) => ({
            triggers: 'phase-end',
            exec: cmds => {
                summon.phaseEndAtk(cmds, { healHidxs: event.heros.allHidxs() }).attach({ element: ELEMENT_TYPE.Hydro });
            },
        })),

    112031: () => summon('虚影').useCnt(1).damage(1).shield(1).statusId().roundEnd()
        .description('【我方出战角色受到伤害时：】抵消{shield}点伤害。；[useCnt]，耗尽时不弃置此牌。；【结束阶段：】弃置此牌，{dealDmg}。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/098f3edd0f9ac347a9424c6417de6987_7446453175998729325.png'),

    112051: (useCnt: number = 2) => summon('化海月').useCnt(useCnt).maxUse(4).maxUse(2, 'v5.3.0').damage(1).heal(1)
        .description('【结束阶段：】{dealDmg}，治疗我方出战角色{shield}点。；[useCnt]')
        .description('【结束阶段：】{dealDmg}，治疗我方出战角色{shield}点。；【[可用次数]：{useCnt}】', 'v5.3.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/02/04/12109492/4608304a2a01f7f33b59b731543a761b_3713077215425832494.png'),

    112062: () => summon('清净之园囿').useCnt(2).damage(2)
        .description('{defaultAtk。}；【此召唤物在场时：】我方角色「普通攻击」造成的伤害+1。')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/03/28/12109492/ef32ccb60a38cb7bfa31372dd5953970_1908841666370199656.png')
        .handle((_, event) => ({
            addDmgType1: 1,
            triggers: ['phase-end', 'skilltype1'],
            isNotAddTask: event.trigger == 'skilltype1',
            isOnlyPhaseEnd: true,
        })),

    112082: () => summon('丰穰之核').useCnt(1).maxUse(3).damage(2).dendro()
        .description('{defaultAtk。}；【我方宣布结束时：】如果此牌的[可用次数]至少为2，则造成2点[草元素伤害]。（需消耗[可用次数]）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/11/08/258999284/865915f8734cdc641df43198eb728497_5603461429712047360.png')
        .handle(summon => {
            const triggers: Trigger[] = ['phase-end'];
            if (summon.useCnt >= 2) triggers.push('end-phase');
            return { triggers }
        }),

    112111: (useCnt: number = 2) => summon('沙龙成员').useCnt(useCnt).maxUse(4).damage(1)
        .description('{defaultAtk。如果我方存在生命值至少为6的角色，则对一位受伤最少的我方角色造成1点[穿透伤害]，然后再造成1点[水元素伤害]。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/03/258999284/8cfed9e54e85d3bd44fc7e7e3aa9564a_6917287984925848695.png')
        .handle((summon, event) => {
            const { tround, heros } = event;
            const hasTround = tround == 0 && heros.some(h => h.hp >= 6);
            return {
                triggers: 'phase-end',
                tround: isCdt(hasTround, 1),
                exec: cmds => {
                    if (!hasTround) summon.phaseEndAtk(cmds).clear();
                    if (tround == 1) cmds.attack(1, DAMAGE_TYPE.Pierce, { hidxs: heros.getMinHurtHidxs(), isOppo: false });
                    cmds.attack();
                },
            }
        }),

    112112: (useCnt: number = 2) => summon('众水的歌者').useCnt(useCnt).maxUse(4).heal(1)
        .description('【结束阶段：】治疗所有我方角色1点。如果我方存在生命值不多于5的角色，则再治疗一位受伤最多的角色1点。；[useCnt]')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/03/258999284/e223897c5723dcc6b6ea50fcdf966232_9198406692148038444.png')
        .handle((summon, event) => {
            const { tround, heros } = event;
            const hasTround = tround == 0 && heros.some(h => h.hp <= 4);
            return {
                triggers: 'phase-end',
                tround: isCdt(hasTround, 1),
                exec: cmds => {
                    if (!hasTround) summon.phaseEndAtk(cmds).clear();
                    cmds.heal(summon.shieldOrHeal, { hidxs: heros.allHidxs() });
                    if (tround == 0) return;
                    cmds.clear().heal(1, { target: CMD_MODE.MaxHurt });
                },
            }
        }),

    112144: () => summon('鲨鲨飞弹').useCnt(2).maxUse(MAX_USE_COUNT).damage(2).description('{defaultAtk。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/12/31/258999284/2cac5c299862a3ba055935093fd9baa1_2832493176442019382.png'),

    112161: () => summon('冷静一下鸭').useCnt(2).damage(2).description('{defaultAtk。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/09/80663279/bc5410590c8655456cf5a60eeaafe63c_822767775418607946.png'),

    113021: () => summon('锅巴').useCnt(2).damage(2).description('{defaultAtk。}')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/19b63677c8f4e6cabed15711be406e09_2795447472820195792.png'),

    113041: () => summon('兔兔伯爵').useCnt(1).shield(2).damage(2).usedRoundEnd().statusId()
        .description('【我方出战角色受到伤害时：】抵消{shield}点伤害。；[useCnt]，耗尽时不弃置此牌。；【结束阶段，如果可用次数已耗尽：】弃置此牌以{dealDmg}。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/17/183046623/6864ff4d13f55e24080152f88fef542f_1635591582740112856.png')
        .handle((summon, event, ver) => {
            const { heros, atkHidx, talent, trigger } = event;
            const triggers: Trigger[] = ['phase-end'];
            const hero = heros[atkHidx];
            const cnt = isCdt(hero?.id == getHidById(summon.id) && !!talent, ver.lt('v4.2.0') && !ver.isOffline ? 3 : 4);
            if (cnt) triggers.push('after-skilltype1');
            return {
                triggers,
                exec: cmds => {
                    if (trigger == 'after-skilltype1') summon.dispose();
                    cmds.attack(cnt);
                },
            }
        }),

    113093: () => summon('净焰剑狱领域').useCnt(3).damage(1)
        .description('{defaultAtk。}；【当此召唤物在场且〖hro〗在我方后台，我方出战角色受到伤害时：】抵消1点伤害\\；然后，如果【hro】生命值至少为7，则对其造成1点[穿透伤害]。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/09/22/258999284/5fe195423d5308573221c9d25f08d6d7_2012000078881285374.png')
        .handle((_, event) => {
            const { trigger } = event;
            if (['enter', 'turn-end'].includes(trigger)) return { triggers: trigger, isOnlyPhaseEnd: true, isNotAddTask: true, status: 113094 }
            return { triggers: 'phase-end' }
        }),

    113101: () => summon('怪笑猫猫帽').useCnt(1).maxUse(2).damage(1).description('{defaultAtk。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/27885c0d6d1bd4ae42ea0d69d357198d_8888407409706694377.png'),

    114011: (isTalent: boolean = false) => summon('奥兹').useCnt(2).damage(1).talent(isTalent)
        .description(`{defaultAtk。}${isTalent ? '；【hro】「普通攻击」后：造成2点[雷元素伤害]。（需消耗[可用次数]）' : ''}`)
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/ea0ab20ac46c334e1afd6483b28bb901_2978591195898491598.png')
        .handle((summon, event) => {
            const { heros, trigger } = event;
            const triggers: Trigger[] = ['phase-end'];
            const damage = isCdt(trigger != 'phase-end', 2);
            if (heros.get(summon.id)?.isFront && summon.isTalent) {
                triggers.push('after-skilltype1');
            }
            return { triggers, exec: cmds => summon.phaseEndAtk(cmds).clear().attack(damage) }
        }),

    114061: () => summon('天狗咒雷·伏').useCnt(1).damage(1)
        .description('{defaultAtk，我方出战角色附属【sts114063】。}')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/02/04/12109492/aef9cba89ecb16fa0d73ffef53cad44e_6822516960472237055.png')
        .handle(summon => ({
            triggers: 'phase-end',
            exec: cmds => summon.phaseEndAtk(cmds).getStatus(114063),
        })),

    114062: () => summon('天狗咒雷·雷砾').useCnt(2).damage(2)
        .description('{defaultAtk，我方出战角色附属【sts114063】。}')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/02/04/12109492/51bca1f202172ad60abbace59b96c346_7973049003331786903.png')
        .handle(summon => ({
            triggers: 'phase-end',
            exec: cmds => summon.phaseEndAtk(cmds).getStatus(114063),
        })),

    114071: () => summon('雷罚恶曜之眼').useCnt(3).damage(1)
        .description('{defaultAtk。}；【此召唤物在场时：】我方角色「元素爆发」造成的伤害+1。')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/17/183046623/a27cfa39a258ff4b80f01b1964e6faac_1649452858766133852.png')
        .handle(() => ({ addDmgType3: 1, triggers: 'phase-end' })),

    114081: (dmg: number = 1) => summon('杀生樱').useCnt(3).maxUse(6).damage(dmg)
        .description('{defaultAtk。}；【我方宣布结束时：】如果此牌的[可用次数]至少为4，则造成1点[雷元素伤害]。（需消耗[可用次数]）')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/17/183046623/d63267f4388f521b1481a85ace6de257_3147336152102036232.png')
        .handle(summon => {
            const triggers: Trigger[] = ['phase-end'];
            if (summon.useCnt >= 4) triggers.push('end-phase');
            return { triggers }
        }),

    114092: () => summon('蔷薇雷光').useCnt(2).damage(2).description('{defaultAtk。}')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/08/03/203927054/0ea69a82861d8469ecdbbc78797e9fd8_3713104012683105893.png'),

    114101: () => summon('售后服务弹').useCnt(1).damage(1).description('{defaultAtk。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/11/04/258999284/fe4516935ffa9eb9b193411113fa823f_372775257521707079.png'),

    114102: (isTalent: boolean = false) => summon('灯中幽精').useCnt(2).heal(2).talent(isTalent).plus(isTalent)
        .description(`【结束阶段：】治疗我方出战角色{shield}点，并使其获得1点[充能]。${isTalent ? '；治疗生命值不多于6的角色时，治疗量+1\\；使没有[充能]的角色获得[充能]时，获得量+1。' : ''}；[useCnt]`)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/11/04/258999284/c8209ff8f2c21e01e4e05203385410d7_8366905551575281519.png')
        .handle((summon, event) => ({
            triggers: 'phase-end',
            exec: cmds => {
                const { hero } = event;
                summon.phaseEndAtk(cmds).clear()
                    .heal(isCdt(hero.hp <= 6 && summon.isTalent, summon.shieldOrHeal + 1))
                    .getEnergy(hero.energy == 0 && summon.isTalent ? 2 : 1);
            }
        })),

    114161: () => summon('超音灵眼').useCnt(3).damage(1).statusId()
        .description('{defaultAtk。；【我方出战角色受到伤害时：】抵消1点伤害，然后此牌可用次数-1。（每回合1次）}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/01/12/258999284/2a179be505d2c8e9097709a17b223db7_4957973981423613982.png'),

    114171: () => summon('薇尔琪塔').useCnt(2).damage(1).description('{defaultAtk。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/27cd7d32d8108332a19ea56241928e4a_1680338304291637262.png'),

    115011: (isTalent: boolean = false) => summon('大型风灵').useCnt(3).damage(2).talent(isTalent)
        .description(`{defaultAtk。}；【我方角色或召唤物引发扩散反应后：】转换此牌的元素类型，改为造成被扩散的元素类型的伤害。（离场前仅限一次）${isTalent ? '；【此召唤物在场时：】如果此牌的元素已转换，则使我方造成的此类元素伤害+1。' : ''}`)
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/9ed867751e0b4cbb697279969593a81c_1968548064764444761.png')
        .handle((summon, event) => {
            const { trigger } = event;
            const triggers: Trigger[] = ['phase-end'];
            const changeElTrgs = ['-dmg', '-dmg-Swirl'].map(t => ELEMENT_TYPE[summon.element as ElementType] + t) as Trigger[];
            if (summon.element == ELEMENT_TYPE.Anemo) triggers.push('elReaction-Anemo');
            const isTalent = summon.isTalent && summon.element != ELEMENT_TYPE.Anemo && changeElTrgs.some(t => t == trigger);
            if (isTalent) triggers.push(...changeElTrgs);
            return {
                triggers,
                isNotAddTask: isTalent,
                addDmgCdt: isCdt(isTalent, 1),
                exec: cmds => {
                    if (trigger == 'phase-end') return summon.phaseEndAtk(cmds);
                    summon.changeAnemoElement(trigger);
                }
            }
        }),

    115021: () => summon('蒲公英领域').useCnt(3).useCnt(2, 'v5.3.0').damage(1).damage(2, 'v4.2.0').heal(1)
        .description('{defaultAtk，治疗我方出战角色{shield}点。}')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/13c4609aff96cf57ad218ddf954ecc08_1272742665837129862.png')
        .handle((_, event) => {
            const { talent, trigger } = event;
            return {
                triggers: ['phase-end', 'Anemo-dmg'],
                isNotAddTask: trigger == 'Anemo-dmg',
                addDmgCdt: isCdt(!!talent, 1),
                isOnlyPhaseEnd: true,
            }
        }),

    115034: () => summon('暴风之眼').useCnt(2).damage(2)
        .description('{defaultAtk，对方切换到[距离我方出战角色最近的角色]。}；【我方角色或召唤物引发扩散反应后：】转换此牌的元素类型，改为造成被扩散的元素类型的伤害。（离场前仅限一次）')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/17/183046623/b0b8a8e9a43548bc39fceba101ea0ab6_1760632395524982528.png')
        .handle((summon, event) => {
            const { heros, hidx, trigger } = event;
            const triggers: Trigger[] = ['phase-end'];
            if (summon.element == ELEMENT_TYPE.Anemo) triggers.push('elReaction-Anemo');
            return {
                triggers,
                exec: cmds => {
                    if (trigger == 'phase-end') {
                        return summon.phaseEndAtk(cmds).switchTo(heros.getNearestHidx(hidx), true);
                    }
                    summon.changeAnemoElement(trigger);
                }
            }
        }),

    115052: () => summon('流风秋野').useCnt(3).damage(1)
        .description('{defaultAtk。}；【我方角色或召唤物引发扩散反应后：】转换此牌的元素类型，改为造成被扩散的元素类型的伤害。（离场前仅限一次）')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/07/07/183046623/8296c70266ae557b635c27b20e2fd615_5814665570399175790.png')
        .handle((summon, event) => {
            const { trigger } = event;
            const triggers: Trigger[] = ['phase-end'];
            if (summon.element == ELEMENT_TYPE.Anemo) triggers.push('elReaction-Anemo');
            return {
                triggers,
                exec: cmds => {
                    if (trigger == 'phase-end') return summon.phaseEndAtk(cmds);
                    summon.changeAnemoElement(trigger);
                }
            }
        }),

    115072: () => summon('不倒貉貉').useCnt(2).damage(1).heal(2)
        .description('{defaultAtk，治疗我方受伤最多的角色{shield}点。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/25/258999284/e78e66eddfb70ab60a6f4d3733a8c3ab_4021248491292359775.png')
        .handle((summon, event) => ({
            triggers: 'phase-end',
            exec: cmds => summon.phaseEndAtk(cmds, { healHidxs: event.heros.getMaxHurtHidxs() }),
        })),

    115082: () => summon('惊奇猫猫盒').useCnt(2).damage(1)
        .description('{defaultAtk。}；【当此召唤物在场，我方出战角色受到伤害时：】抵消1点伤害。（每回合1次）；【我方角色受到‹1冰›/‹2水›/‹3火›/‹4雷›元素伤害时：】转换此牌的元素类型，改为造成所受到的元素类型的伤害。（离场前仅限一次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/18e98a957a314ade3c2f0722db5a36fe_4019045966791621132.png')
        .handle((summon, event) => {
            const { trigger, dmgElement } = event;
            if (['enter', 'turn-end'].includes(trigger)) return { triggers: trigger, isOnlyPhaseEnd: true, isNotAddTask: true, status: 115083 }
            const triggers: Trigger[] = ['phase-end'];
            if (summon.element == ELEMENT_TYPE.Anemo) {
                triggers.push('Hydro-getdmg', 'Pyro-getdmg', 'Electro-getdmg', 'Cryo-getdmg');
            }
            return {
                triggers,
                exec: cmds => {
                    if (trigger == 'phase-end') return summon.phaseEndAtk(cmds);
                    if (trigger.includes('-getdmg') && dmgElement && summon.element == ELEMENT_TYPE.Anemo) {
                        summon.element = dmgElement as ElementType;
                    }
                },
            }
        }),

    115093: (isTalent: boolean = false) => summon('赫耀多方面体').useCnt(3).damage(1).talent(isTalent)
        .description('{defaultAtk。}；【此召唤物在场时：】敌方角色受到的[风元素伤害]+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/d51fd00a7e640ba13b62315e5184be58_168888966568961527.png')
        .handle((summon, event) => {
            const { trigger } = event;
            const triggers: Trigger[] = ['Anemo-getdmg-oppo', 'phase-end'];
            if (summon.isTalent) triggers.push('phase-start', 'enter');
            return {
                addDmgCdt: 1,
                isNotAddTask: trigger == 'Anemo-getdmg-oppo',
                triggers,
                exec: cmds => {
                    if (trigger == 'phase-end') return summon.phaseEndAtk(cmds);
                    if (['phase-start', 'enter'].includes(trigger)) cmds.getDice(1, { element: ELEMENT_TYPE.Anemo });
                },
            }
        }),

    115143: () => summon('小貘').useCnt(3).icon(STATUS_ICON.Special).variables('effect', 1)
        .description('【结束阶段：】生成1张【crd115142】，将其置于我方牌组顶部。；[useCnt]')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/09/09/258999284/3239cfe075a9f6225356b5b540fb499d_7481632229215926025.png')
        .handle(summon => ({
            triggers: 'phase-end',
            exec: cmds => summon.phaseEndAtk(cmds).addCard(1, 115142, { scope: 1 }),
        })),

    116031: () => summon('岩脊').useCnt(2).damage(1).description('{defaultAtk。}')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/17/183046623/251c5e32d6cbdfb4c4d0e14e7088ab67_7008401766526335309.png'),

    116041: () => summon('阳华').useCnt(3).damage(1).perCnt(1)
        .description('{defaultAtk。}；【此召唤物在场，我方执行「切换角色」行动时：】将此次切换视为「[快速行动]」而非「[战斗行动]」。（每回合1次）')
        .description('{defaultAtk。}；【此召唤物在场时：】我方角色进行[下落攻击]时少花费1个[无色元素骰]。（每回合1次）', 'v4.8.0')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/08/02/82503813/5e2b48f4db9bfae76d4ab9400f535b4f_1116777827962231889.png')
        .handle((summon, event, ver) => {
            const { talent, isFallAtk, isMinusDiceSkill, isQuickAction, trigger } = event;
            const triggers: Trigger[] = ['phase-end'];
            if (isMinusDiceSkill && (ver.lt('v4.8.0') && !ver.isOffline)) triggers.push('fallatk');
            let minusDiceCdt = isFallAtk;
            if (ver.lt('v4.8.0') && !ver.isOffline) {
                minusDiceCdt &&= summon.perCnt > 0;
            } else {
                if (!isQuickAction && summon.perCnt > 0) triggers.push('minus-switch');
                minusDiceCdt &&= !!talent;
            }
            return {
                minusDiceSkill: isCdt(minusDiceCdt, { skilltype1: [0, 1, 0] }),
                isNotAddTask: trigger != 'phase-end',
                triggers,
                isQuickAction: trigger == 'minus-switch',
                exec: cmds => {
                    if (trigger == 'phase-end') return summon.phaseEndAtk(cmds);
                    if (trigger == 'fallatk') return summon.minusPerCnt();
                    if (trigger == 'minus-switch') summon.minusPerCnt();
                }
            }
        }),

    116051: () => summon('阿丑').useCnt(1).damage(1).shield(1).perCnt(1).statusId().roundEnd()
        .description('【我方出战角色受到伤害时：】抵消{shield}点伤害。；[useCnt]，耗尽时不弃置此牌。；【此召唤物在场期间可触发1次：】我方角色受到伤害后，为【hro】附属【sts116054】。；【结束阶段：】弃置此牌，{dealDmg}，并为【hro】附属【sts116054】。')
        .description('【我方出战角色受到伤害时：】抵消{shield}点伤害。；[useCnt]，耗尽时不弃置此牌。；【此召唤物在场期间可触发1次：】我方角色受到伤害后，为【hro】附属【sts116054】。；【结束阶段：】弃置此牌，{dealDmg}。', 'v6.5.0')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/03/28/12109492/9beb8c255664a152c8e9ca35697c7d9e_263220232522666772.png')
        .handle((summon, event, ver) => {
            const { heros, trigger } = event;
            const hero = heros.get(summon.id);
            return {
                triggers: ['phase-end', 'getdmg'],
                isNotAddTask: trigger == 'getdmg',
                exec: cmds => {
                    if (trigger == 'phase-end') {
                        if (ver.gte('v6.5.0')) cmds.getStatus(116054, { hidxs: hero?.hidx })
                        return summon.phaseEndAtk(cmds);
                    }
                    if (summon.perCnt <= 0 || trigger != 'getdmg' || !hero || hero.hp <= 0) return;
                    summon.minusPerCnt();
                    cmds.getStatus(116054, { hidxs: hero.hidx });
                },
            }
        }),

    116062: () => summon('大将威仪').useCnt(2).damage(1)
        .description('{defaultAtk。；如果队伍中存在2名‹6岩元素›角色，则生成【sts111】。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/669b37ae522405031419cd14f6e8daf0_5829987868413544081.png')
        .handle((summon, event) => ({
            triggers: 'phase-end',
            exec: cmds => {
                summon.phaseEndAtk(cmds);
                if (event.heros.filter(h => h.element == ELEMENT_TYPE.Geo).length >= 2) {
                    cmds.getStatus(111);
                }
            }
        })),

    116082: () => summon('金花礼炮').useCnt(2).damage(1)
        .description('{defaultAtk，抓1张【crd116081】。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/ca1b1317e66c9b1092afa2a516dddcd4_5204752880345309322.png')
        .handle(summon => ({
            triggers: 'phase-end',
            exec: cmds => summon.phaseEndAtk(cmds).getCard(1, { card: 116081, isFromPile: true }),
        })),

    116091: () => summon('不悦挥刀之袖').useCnt(2).damage(1)
        .description('{defaultAtk。}；【此牌在场时：】我方【hro】造成的[物理伤害]变为[岩元素伤害]，且「普通攻击」造成的[岩元素伤害]+1。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/8c0d9573073fee39837238debd80774c_1966112146303462873.png')
        .handle((summon, event) => {
            const hero = event.heros.get(summon.id);
            const triggers: Trigger[] = ['enter', 'phase-end'];
            if (!hero?.heroStatus.has(116098)) triggers.push('revive');
            return {
                triggers,
                isNotAddTask: event.trigger == 'enter',
                exec: cmds => {
                    if (event.trigger == 'phase-end') return summon.phaseEndAtk(cmds);
                    cmds.getStatus(116098, { hidxs: hero?.hidx });
                }
            }
        }),

    116092: () => summon('无事发生之袖').useCnt(2).damage(1).perCnt(1)
        .description('{defaultAtk。}；【此牌在场时，我方使用技能后：】切换至下一个我方角色。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/98131080535cd67357f26c38e2294630_5447717373017140684.png')
        .handle((summon, event) => {
            const { trigger } = event;
            const triggers: Trigger[] = ['phase-end'];
            if (summon.perCnt > 0) triggers.push('after-skill');
            return {
                triggers,
                exec: cmds => {
                    if (trigger == 'phase-end') return summon.phaseEndAtk(cmds);
                    if (trigger == 'after-skill') {
                        summon.minusPerCnt();
                        cmds.switchAfter();
                    }
                }
            }
        }),

    116093: () => summon('轻松迎敌之袖').useCnt(2).damage(1).perCnt(1)
        .description('{defaultAtk。}；【此牌在场时，〖hro〗以外的我方角色使用技能后：】{dealDmg}。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/47a725b8793a1379e47d5715edbbdf15_6178888087176525256.png')
        .handle((summon, event) => {
            const { source, trigger } = event;
            const triggers: Trigger[] = ['phase-end'];
            if (source != getHidById(summon.id) && summon.perCnt > 0) triggers.push('after-skill');
            return {
                triggers,
                exec: cmds => {
                    if (trigger == 'phase-end') return summon.phaseEndAtk(cmds);
                    if (trigger == 'after-skill') {
                        summon.minusPerCnt();
                        cmds.attack();
                    }
                },
            }
        }),

    116094: () => summon('平静养身之袖').useCnt(2).damage(1).description('{defaultAtk。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/146a6915e6959c88352ca50b671726f1_8195662062376364418.png'),

    116095: () => summon('闭目战斗之袖').useCnt(2).damage(1).perCnt(2)
        .description('{defaultAtk。}；【此牌在场时：】我方【hro】及【千织的自动制御人形】造成的[岩元素伤害]+1。（每回合2次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/2c436857aec7c71268ae762835386ffc_7173560903994006420.png')
        .handle((summon, event) => {
            const { source, isSummon, trigger } = event;
            const triggers: Trigger[] = ['phase-end'];
            const hid = getHidById(summon.id);
            const isAddDmg = summon.perCnt > 0 && (source == hid || getHidById(isSummon) == hid);
            if (isAddDmg) triggers.push('Geo-dmg');
            return {
                triggers,
                isNotAddTask: trigger != 'phase-end',
                addDmgCdt: isCdt(isAddDmg, 1),
                exec: cmds => {
                    if (trigger == 'phase-end') return summon.phaseEndAtk(cmds);
                    if (trigger == 'Geo-dmg') summon.minusPerCnt();
                }
            }
        }),

    116096: () => summon('侧目睥睨之袖').useCnt(2).damage(1).perCnt(1)
        .description('{defaultAtk。}；【〖hro〗进行「普通攻击」时：】少花费1个元素骰。（每回合1次）')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/8c0d9573073fee39837238debd80774c_1093502271962485608.png')
        .handle((summon, event) => {
            const { heros, isMinusDiceSkill, trigger } = event;
            const hero = heros.get(summon.id);
            const triggers: Trigger[] = ['phase-end'];
            const isMinus = summon.perCnt > 0 && hero?.isFront;
            if (isMinus && isMinusDiceSkill) triggers.push('skilltype1');
            return {
                triggers,
                minusDiceSkill: isCdt(isMinus, { skilltype1: [0, 0, 1] }),
                isNotAddTask: trigger != 'phase-end',
                exec: cmds => {
                    if (trigger == 'phase-end') return summon.phaseEndAtk(cmds);
                    if (trigger == 'skilltype1') summon.minusPerCnt();
                }
            }
        }),

    116097: () => summon('千织的自动制御人形').descriptionOnly('千织拥有多种自动制御人形，不但能自动发起攻击，还会提供多种增益效果。'),

    116103: () => summon('冲天转转·脱离').useCnt(1).damage(1)
        .description('{defaultAtk，对下一个敌方后台角色造成1点[穿透伤害]。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/cc08c2c835426ea190041ff7be7ff0c9_1608888123917049873.png')
        .handle((summon, event) => ({
            triggers: 'phase-end',
            exec: cmds => {
                const { eheros, combatStatus } = event;
                summon.phaseEndAtk(cmds);
                const hidxs = eheros.getNextBackHidx();
                if (hidxs.length) cmds.attack(combatStatus.has(116101) ? 2 : 1, DAMAGE_TYPE.Pierce, { hidxs });
            }
        })),

    116140: () => summon('银色豚兽').useCnt(2).damage(0).physical().variables('effect')
        .description('【结束阶段：】治疗受伤最多的我方角色1点。；【我方其他召唤物造成伤害时：】自身凶猛值+1。；【此卡牌被弃置时：】如果[可用次数]为0，造成等同于凶猛值的[物理伤害]。；[useCnt]')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/12/16/258999284/b75e22727bfd6da3c7c149c1d7f1501c_5521261874533917518.png')
        .handle((summon, event) => {
            const { heros, trigger, isSummon } = event;
            const triggers: Trigger[] = ['phase-end', 'destroy'];
            if (isSummon != -1 && isSummon != summon.id) triggers.push('dmg');
            return {
                triggers,
                isImmediate: trigger != 'phase-end',
                exec: cmds => {
                    if (trigger == 'phase-end') {
                        cmds.heal(1, { hidxs: heros.getMaxHurtHidxs() });
                        return summon.minusUseCnt();
                    }
                    if (trigger == 'dmg') return ++summon.damage;
                    if (trigger == 'destroy' && summon.useCnt == 0) return cmds.attack();
                }
            }
        }),

    116141: () => summon('露米·普通厉害形态').useCnt(1).damage(1).description('{defaultAtk。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/12/16/258999284/20668325b2d852048b3fcc5d29f22f60_8418514249778545400.png'),

    116142: () => summon('露米·超厉害形态').useCnt(1).damage(2).description('{defaultAtk。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/12/16/258999284/05b15ee82e5dcbde2411b153da60e770_3709943721539857489.png'),

    116145: () => summon('颜色罕见的豚兽').useCnt(2).description('【结束阶段：】不进行任何行动。；[useCnt]')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/12/16/258999284/489de2e801356fdc0cda04302ef2594b_8128692739745705939.png'),

    116148: () => summon('凶猛伙伴').useCnt(1).damage(2).physical().description('{defaultAtk，然后触发【此卡牌】以外我方全体召唤物的【结束阶段】效果。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/12/16/258999284/fff5c8ab2aacfaca501e2636859480b8_8699211296032357242.png')
        .handle((summon, event) => ({
            triggers: 'phase-end',
            exec: cmds => {
                summon.phaseEndAtk(cmds)
                    .summonTrigger({ selectSummon: event.summons.filter(s => s.entityId != summon.entityId).map(s => s.entityId) });
            }
        })),

    117011: () => summon('柯里安巴').useCnt(2).damage(2).description('{defaultAtk。}')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/4562f5108720b7a6048440a1b86c963d_9140007412773415051.png'),

    117022: () => summon('藏蕴花矢').useCnt(1).maxUse(2).damage(1).description('{defaultAtk。}')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/03/28/12109492/dc8e548704ca0e52d1c6669fac469b3d_5168805556784249785.png'),

    117041: (isTalent: boolean = false) => summon('月桂·抛掷型').useCnt(2).damage(1).heal(1).talent(isTalent)
        .description(`{defaultAtk，治疗我方受伤最多的角色{shield}点。${isTalent ? '；如果可用次数仅剩余1，则此效果造成的伤害和治疗各+1。' : ''}}`)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/09/24/258999284/7bc79d56afd059a2f88d45ae0c500923_7487275599868058123.png')
        .handle((summon, event) => ({
            triggers: 'phase-end',
            exec: cmds => {
                const isLast = summon.isTalent && summon.useCnt == 1;
                summon.phaseEndAtk(cmds).clear().attack(isCdt(isLast, summon.damage + 1));
                const hidxs = event.heros.getMaxHurtHidxs();
                if (hidxs.length > 0) cmds.heal(isCdt(isLast, summon.shieldOrHeal + 1), { hidxs });
            }
        })),

    117051: () => summon('游丝徵灵').useCnt(1).damage(1).heal(1)
        .description('{defaultAtk，治疗我方出战角色{shield}点。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/11/04/258999284/42b6402e196eec814b923ac88b2ec3e6_7208177288974921556.png'),

    117093: () => summon('伟大圣龙阿乔').useCnt(2).damage(1)
        .description('{defaultAtk，然后对敌方下一个角色造成1点[草元素伤害]。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/02/11/258999284/3490c9f20c262433875fd6e584e6d627_7543779796581839169.png')
        .handle((summon, event) => ({
            triggers: 'phase-end',
            exec: cmds => summon.phaseEndAtk(cmds, { atkHidxs: event.eheros.allHidxs({ limit: 2 }) }),
        })),

    117101: () => summon('柔灯之匣·一阶').useCnt(3).maxUse(6).damage(1)
        .description('{defaultAtk。；【我方造成燃烧反应伤害后：】此牌升级为【smn117102】。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/4832db511e57a4673f91cfab4ec6e260_2114320537892261405.png')
        .handle((summon, event) => ({
            triggers: ['Burning', 'phase-end'],
            exec: cmds => {
                if (event.trigger == 'Burning') return cmds.changeSummon(summon.id, 117102);
                summon.phaseEndAtk(cmds);
            }
        })),

    117102: (cnt: number = 3) => summon('柔灯之匣·二阶').useCnt(cnt).maxUse(6).damage(2).description('{defaultAtk。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/02806cab25353aa6b35f89c675e517c6_3569134135175708486.png'),

    117103: () => summon('柔灯之匣·三阶').useCnt(1).damage(1).description('{对敌方全体defaultAtk。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/eacf5e3609a63656b348ed0972016239_7375246412914411207.png')
        .handle((summon, event) => ({
            triggers: 'phase-end',
            exec: cmds => summon.phaseEndAtk(cmds, { atkHidxs: event.heros.allHidxs() }),
        })),

    121011: (cnt: number = 2) => summon('冰萤').useCnt(cnt).maxUse(3).damage(1)
        .description('{defaultAtk。}；【〖hro〗「普通攻击」后：】此牌[可用次数]+1。；【〖hro〗受到元素反应伤害后：】此牌[可用次数]-1。')
        .description('{defaultAtk。}；【〖hro〗「普通攻击」后：】此牌[可用次数]+1。；【我方角色受到元素反应伤害后：】此牌[可用次数]-1。', 'v4.1.0')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/17/183046623/e98436c034423b951fb726977b37f6b1_915982547283319448.png')
        .handle((summon, event, ver) => {
            const { trigger, hero, heros, dmgedHidx, talent, getdmg } = event;
            const triggers: Trigger[] = ['phase-end'];
            const dmgedHero = heros[dmgedHidx];
            const hid = getHidById(summon.id);
            const isAtkHero = hero.id == hid;
            const isDmgedHero = dmgedHero?.id == hid && getdmg[dmgedHidx] != -1;
            const isTalent = isAtkHero && talent?.perCnt == -1 && ['after-skilltype1', 'after-skilltype2'].includes(trigger);
            if (ver.lt('v4.1.0') && !ver.isOffline || isDmgedHero) triggers.push('get-elReaction');
            if (trigger == 'get-elReaction' && (ver.lt('v4.1.0') && !ver.isOffline || isDmgedHero)) summon.minusUseCnt();
            if (isAtkHero && isTalent) triggers.push(trigger);
            return {
                triggers,
                isNotAddTask: !isTalent && trigger != 'phase-end',
                exec: cmds => {
                    if (isTalent) {
                        talent.setPerCnt();
                        return cmds.attack(2);
                    }
                    if (trigger == 'phase-end') summon.phaseEndAtk(cmds);
                }
            }
        }),

    121033: () => summon('刺击冰棱').useCnt(2).damage(1)
        .description('{对敌方[距离我方出战角色最近的角色]defaultAtk}。')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/27/258999284/7becac09916614d57a2f084749634d5d_3605800251898465783.png')
        .handle((summon, event) => ({
            triggers: 'phase-end',
            exec: cmds => {
                const { hidx, eheros } = event;
                summon.phaseEndAtk(cmds, { atkHidxs: [eheros.getNearestHidx(hidx)] });
            }
        })),

    121052: (dmg: number = 1) => summon('浮彩分身').useCnt(1).damage(dmg).description('{defaultAtk。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/07/01/258999284/ff0866241b7bf190e7873c35f53006c5_4940030540452704020.png'),

    122011: () => summon('纯水幻形·花鼠').useCnt(2).damage(2).description('{defaultAtk。}')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/9c9ed1587353d9e563a2dee53ffb0e2a_5326741860473626981.png')
        .handle(() => ({ willSummon: 122011, triggers: 'phase-end' })),

    122012: () => summon('纯水幻形·飞鸢').useCnt(3).damage(1).description('{defaultAtk。}')
        .src('#')
        .handle(() => ({ willSummon: 122011, triggers: 'phase-end' })),

    122013: () => summon('纯水幻形·蛙').useCnt(1).useCnt(2, 'v4.3.0').damage(2).shield(1).usedRoundEnd().statusId()
        .description('【我方出战角色受到伤害时：】抵消{shield}点伤害。；[useCnt]，耗尽时不弃置此牌。；【结束阶段，如果可用次数已耗尽：】弃置此牌以{dealDmg}。')
        .src('#')
        .handle(() => ({ willSummon: 122011, triggers: 'phase-end' })),

    122043: (dmg: number = 0, useCnt: number = 0) => summon('黑色幻影').useCnt(useCnt).damage(dmg).electro().statusId()
        .description('【入场时：】获得我方已吞噬卡牌中最高[当前元素骰费用]的「攻击力」，获得该费用的已吞噬卡牌数量的[可用次数]。；【结束阶段：】造成此牌「攻击力」值的[雷元素伤害]。；【我方出战角色受到伤害时：】抵消1点伤害，然后此牌[可用次数]-2。')
        .description('【入场时：】获得我方已吞噬卡牌中最高元素骰费用值的「攻击力」，获得该费用的已吞噬卡牌数量的[可用次数]。；【结束阶段：】造成此牌「攻击力」值的[雷元素伤害]。；【我方出战角色受到伤害时：】抵消1点伤害，然后此牌[可用次数]-2。', 'v6.4.0')
        .description('【入场时：】获得我方已吞噬卡牌中最高元素骰费用值的「攻击力」，获得该费用的已吞噬卡牌数量的[可用次数]。；【结束阶段和我方宣布结束时：】造成此牌「攻击力」值的[雷元素伤害]。；【我方出战角色受到伤害时：】抵消1点伤害，然后此牌[可用次数]-2。', 'v6.1.0')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/71d21daf1689d58b7b86691b894a1d2c_6622906347878958966.png')
        .handle((_s, _e, ver) => {
            const triggers: Trigger[] = ['phase-end'];
            if (ver.lt('v6.1.0')) triggers.push('end-phase');
            return { triggers }
        }),

    122061: () => hero2206summon(),

    122062: () => hero2206summon(),

    122063: () => hero2206summon(),

    122064: () => hero2206summon(),

    122082: () => summon('水滴').useCnt(2).damage(2)
        .description('{如果【hro】未附属【sts122081】，则使其附属【sts122081】\\；否则，defaultAtk。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/08/12/258999284/bac98adbd5b05fd885a81fb310a0da8d_5582465478693376705.png')
        .handle((summon, event) => ({
            triggers: 'phase-end',
            exec: cmds => {
                const hero = event.heros.get(summon.id);
                if (hero?.isDie || hero?.heroStatus.has(122081)) return summon.phaseEndAtk(cmds);
                cmds.getStatus(122081);
                summon.minusUseCnt();
            }
        })),

    123021: () => summon('黯火炉心').useCnt(2).damage(1).pdmg(1)
        .description('{defaultAtk，对所有敌方后台角色造成1点[穿透伤害]。}')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/17/183046623/68087eeb0ffed52029a7ad3220eb04db_2391994745432576824.png'),

    123031: (isTalent: boolean = false) => summon('厄灵·炎之魔蝎').useCnt(2).damage(1).plus(isTalent).talent(isTalent)
        .description(`{defaultAtk${isTalent ? '\\；如果本回合中【hro】使用过「普通攻击」或「元素战技」，则此伤害+1' : ''}。}；【入场时和行动阶段开始：】使我方【hro】附属【sts123033】。(【smn123031】在场时每回合至多${isTalent ? 2 : 1}次，使角色受到的伤害-1。)`)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/12/258999284/8bb20558ca4a0f53569eb23a7547bdff_6164361177759522363.png')
        .handle((summon, event) => ({
            triggers: ['phase-end', 'phase-start'],
            exec: cmds => {
                const { heros, trigger } = event;
                const hero = heros.get(summon.id);
                if (trigger == 'phase-end') {
                    let addDmg = 0;
                    if (hero && hero.hp > 0) {
                        addDmg = +(summon.isTalent && hero.skills.some(sk => (sk.type == SKILL_TYPE.Normal || sk.type == SKILL_TYPE.Elemental) && sk.useCnt > 0));
                    }
                    return summon.phaseEndAtk(cmds).clear().attack(summon.damage + addDmg);
                }
                if (trigger == 'phase-start' && hero && hero.hp > 0) {
                    cmds.getStatus([[123033, summon.isTalent ? 2 : 1]], { hidxs: hero.hidx });
                }
            },
        })),

    124013: () => summon('雷锁镇域').useCnt(2).damage(1).perCnt(1)
        .description('{defaultAtk。}；【此召唤物在场时：】敌方执行「切换角色」行动的元素骰费用+1。（每回合1次）')
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/17/183046623/8df8ffcdace3033ced5ccedc1dc7da68_5001323349681512527.png')
        .handle((summon, event) => {
            const { trigger } = event;
            const triggers: Trigger[] = ['phase-end'];
            if (summon.perCnt > 0) triggers.push('add-switch-oppo');
            return {
                addDiceHero: summon.perCnt,
                isNotAddTask: trigger != 'phase-end',
                triggers,
                exec: cmds => {
                    if (trigger == 'phase-end') return summon.phaseEndAtk(cmds);
                    if (trigger == 'add-switch-oppo') summon.minusPerCnt();
                }
            }
        }),

    124023: () => summon('轰雷禁锢').useCnt(1).damage(3)
        .description('【结束阶段：】对附属【sts124022】的敌方角色{dealDmg}。（如果敌方不存在符合条件角色，则改为对出战角色造成伤害）；[useCnt]')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/05/258999284/552ec062eef427f9a1986f92ee19c716_8843394885297317371.png')
        .handle((summon, event) => {
            const sts124022hidx = event.eheros.find(h => h.heroStatus.has(124022))?.hidx ?? -1;
            const hidxs = isCdt(sts124022hidx != -1, [sts124022hidx]);
            return {
                triggers: 'phase-end',
                exec: cmds => summon.phaseEndAtk(cmds, { atkHidxs: hidxs }),
            }
        }),

    124031: () => summon('共鸣珊瑚珠').useCnt(2).damage(1).description('{defaultAtk。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/25/258999284/5776f31ac915874cb7eadd77a0098839_1777069343038822943.png'),

    124041: () => summon('雷萤').useCnt(3).damage(1)
        .description('{defaultAtk；【敌方累积打出3张行动牌后：】此牌[可用次数]+1。（最多叠加到3）；【〖hro〗受到元素反应伤害后：】此牌[可用次数]-1。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/b49d5bd6e23362e65f2819b62c1752f6_652290106975576928.png')
        .handle((summon, event) => {
            const { trigger, heros, talent, dmgedHidx, getdmg, eCombatStatus } = event;
            const triggers: Trigger[] = ['phase-end'];
            const hero = heros.get(summon.id);
            if ((talent?.perCnt ?? 0) > 0 && summon.useCnt >= 3) triggers.push('action-start');
            const isHero = hero?.isFront && getdmg[dmgedHidx] != -1;
            if (isHero) triggers.push('get-elReaction');
            return {
                triggers,
                isNotAddTask: trigger == 'get-elReaction',
                exec: cmds => {
                    if (trigger != 'get-elReaction') summon.phaseEndAtk(cmds).clear();
                    else summon.minusUseCnt();
                    if (summon.useCnt == 0) eCombatStatus.get(124044)?.dispose();
                    if (trigger == 'get-elReaction') return;
                    if (trigger == 'action-start') talent?.minusPerCnt();
                    cmds.attack();
                }
            }
        }),

    125011: () => summon('剑影·孤风').useCnt(2).damage(1)
        .description('{defaultAtk。}')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/90767acfd11dc25ae46a333557b3ee2a_4658043205818200753.png')
        .handle((summon, event) => {
            const { trigger, skill } = event;
            const triggers: Trigger[] = ['phase-end'];
            if (skill?.id == 25014) triggers.push('after-skilltype3')
            return {
                triggers,
                exec: cmds => {
                    if (trigger == 'phase-end') summon.phaseEndAtk(cmds).clear();
                    cmds.attack();
                },
            }
        }),

    125012: () => summon('剑影·霜驰').useCnt(2).damage(1).cryo()
        .description('{defaultAtk。}')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/3f77ab65d8d940df9b3cf70d96ae0b25_8204101439924542003.png')
        .handle((summon, event) => {
            const { trigger, skill } = event;
            const triggers: Trigger[] = ['phase-end'];
            if (skill?.id == 25014) triggers.push('after-skilltype3')
            return {
                triggers,
                exec: cmds => {
                    if (trigger == 'phase-end') summon.phaseEndAtk(cmds).clear();
                    cmds.attack();
                },
            }
        }),

    126032: () => summon('兽境犬首').useCnt(2).damage(1)
        .description('{defaultAtk，使敌方出战角色附属【sts126031】。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/11/18/258999284/3e32a0169cd4d974e63d42a9db75e7eb_6960651172648088173.png')
        .handle((summon, event) => ({
            triggers: 'phase-end',
            exec: cmds => summon.phaseEndAtk(cmds).getStatus([[126031, !!event.talent]], { isOppo: true }),
        })),

    127022: () => crd12702summon(),

    127023: () => crd12702summon(),

    127024: () => crd12702summon(),

    127025: () => crd12702summon(),

    301028: () => summon('积木小人').from(301033).useCnt(2).damage(1).physical()
        .description('{defaultAtk。}').tag(SUMMON_TAG.Simulanka)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/80704cf14d47841ff54dfd658bdffba4_5364615516522900370.png'),

    301029: () => summon('折纸飞鼠').from(301034).useCnt(2).variables('effect', 1).icon(STATUS_ICON.Special)
        .description(`【结束阶段：】获得{effect}层【sts169】。；[useCnt]`).tag(SUMMON_TAG.Simulanka)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/b1d95145d18301e8c5d22b8f314d95b3_4086315130176794183.png')
        .handle(summon => ({
            triggers: 'phase-end',
            exec: cmds => {
                cmds.getStatus([[169, summon.variables.effect]]);
                summon.minusUseCnt();
            }
        })),

    301030: () => summon('跳跳纸蛙').from(301035).useCnt(2).variables('effect', 1).icon(STATUS_ICON.Special)
        .description(`【结束阶段：】抓{effect}张牌。；[useCnt]`).tag(SUMMON_TAG.Simulanka)
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/40278ec42e615000753d766e5e6ddf22_1265067356573715766.png')
        .handle(summon => ({
            triggers: 'phase-end',
            exec: cmds => {
                cmds.getCard(summon.variables.effect);
                summon.minusUseCnt();
            }
        })),

    301031: () => summon('折纸胖胖鼠').from(301036).useCnt(1).heal(2).tag(SUMMON_TAG.Simulanka)
        .description('【结束阶段：】治疗受伤最多的我方角色{shield}点。；[useCnt]')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/8f36cb575445a91e8db23f3d50c9e96c_5654752298718783353.png')
        .handle((summon, event) => {
            const hidxs = event.heros.getMaxHurtHidxs();
            return {
                triggers: isCdt(hidxs.length > 0, 'phase-end'),
                exec: cmds => cmds.heal(summon.shieldOrHeal, { hidxs }).res,
            }
        }),

    301041: () => summon('回天的圣主').from(321034).useCnt(3).damage(2).pierce()
        .description('{defaultAtk。；此卡牌被弃置时，对场上生命值最高的一名角色造成3点[穿透伤害]。}')
        .description('{defaultAtk。；此卡牌被弃置时，对场上生命值最高的一名角色造成5点[穿透伤害]。}', 'v7.0.0')
        .src('https://patchwiki.biligame.com/images/ys/7/7d/f40k9q77njtzc0xwvggtce8cj4h7drn.png')
        .handle((summon, event, ver) => ({
            triggers: ['phase-end', 'destroy'],
            exec: cmds => {
                const { trigger, heros, eheros } = event;
                if (trigger == 'phase-end') return summon.phaseEndAtk(cmds);
                const maxHp = Math.max(...[...heros, ...eheros].map(h => h.hp));
                const hidxs = eheros.allHidxs({ cdt: h => h.hp == maxHp, limit: 1 });
                const cnt = ver.lt('v7.0.0') ? 5 : 3;
                if (hidxs.length > 0) cmds.attack(cnt, DAMAGE_TYPE.Pierce, { hidxs });
                else cmds.attack(cnt, DAMAGE_TYPE.Pierce, { hidxs: heros.allHidxs({ cdt: h => h.hp == maxHp, limit: 1 }), isOppo: false });
            }
        })),

    302201: () => summon('愤怒的太郎丸').from(322024).useCnt(2).damage(2).physical().description('{defaultAtk。}')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/21981b1c1976bec9d767097aa861227d_6685318429748077021.png'),

    303211: () => summon('冰箭丘丘人').from(332015).useCnt(2).damage(1).cryo().description('{defaultAtk。}')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/12/183046623/ba55e6e19d419b16ec763dfcfb655834_213836850123099432.png'),

    303212: () => summon('水丘丘萨满').from(332015).useCnt(2).damage(1).hydro().description('{defaultAtk。}')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/12/183046623/1fc573971ff6d8a6ede47f966be9a6a9_2274801154807218394.png'),

    303213: () => summon('冲锋丘丘人').from(332015).useCnt(2).damage(1).pyro().description('{defaultAtk。}')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/12/183046623/b2751af5c3dddc5a4bf7909bd2382adc_8142471467728886523.png'),

    303214: () => summon('雷箭丘丘人').from(332015).useCnt(2).damage(1).electro().description('{defaultAtk。}')
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/12/183046623/084fbb351267f4a6eb5b4eb167cebe51_7018603863032841385.png'),

    303245: (dmg: number = 0, useCnt: number = 0) =>
        summon('「邪龙」').from(332051).pierce()
            .useCnt(1 + Math.min(4, useCnt)).useCnt(1 + Math.min(5, useCnt), 'v6.2.0')
            .damage(1 + Math.min(4, dmg)).damage(1 + Math.min(5, dmg), 'v6.2.0')
            .description('{defaultAtk。}')
            .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/09/08/258999284/9362e2d9730bee84d5b41850a1e0e9bd_5229484141013095084.png'),

}

export const summonsTotal = (version: Version = VERSION[0]) => {
    if (version == 'vlatest') version = VERSION[0];
    const summons: Summon[] = [];
    for (const idx in allSummons) {
        const summonBuilder = allSummons[idx]();
        if (summonBuilder.isOnlyExplain) continue;
        summons.push(summonBuilder.version(version).id(+idx).done());
    }
    return summons;
}

export const newSummon = (version?: Version, options: { diff?: Record<number, Version>, dict?: Record<number, number> } = {}) => {
    return (id: number, ...args: any) => {
        try {
            const { diff = {}, dict = {} } = options;
            const dversion = diff[getDerivantParentId(id, dict)] ?? diff[getHidById(id)] ?? diff[id] ?? version;
            return allSummons[id](...args).id(id).version(dversion).done();
        } catch (e) {
            throw new Error(`not found summon id: ${id}, ${e}`);
        }
    }
}