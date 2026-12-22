import { Hero, Trigger } from '../../typing';
import { CARD_SUBTYPE, CMD_MODE, DAMAGE_TYPE, ELEMENT_CODE, ELEMENT_TYPE, HERO_TAG, PureElementType, STATUS_TYPE, SWIRL_ELEMENT_TYPE, VERSION, Version } from '../constant/enum.js';
import { NULL_HERO } from '../constant/init.js';
import { getObjById, hasObjById } from '../utils/gameUtil.js';
import { isCdt } from '../utils/utils.js';
import { hero } from './builder/heroBuilder.js';
import { skill } from './builder/skillBuilder.js';
import { allSkills } from './skills.js';

// 11xx：冰
// 12xx：水
// 13xx：火
// 14xx：雷
// 15xx：风
// 16xx：岩
// 17xx：草
// 2xxx：原魔
// 6xxx：变换形态

const allHeros: Record<number, () => ReturnType<typeof hero>> = {

    1101: () => hero(1).name('甘雨').offline('v1').maxHp(12).maxHp(10, 'v5.5.0', 'v1').liyue().cryo().bow()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/07/195563531/e5c7d702f8033c4361f3b25a7f0b8b30_7432225060782505988.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u63dbg/a8c456eaabf9469d200b01e0a2f49bdd.png')
        .normalSkill('流天射术')
        .skills(
            skill('山泽麟迹').description('{dealDmg}，生成【sts111012】。')
                .src('https://patchwiki.biligame.com/images/ys/f/f8/0pge9o51iepqfdd3n8zu9uxfmo08t4u.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/24/12109492/6e5de97b92327dc32895d68abb2f74ea_9018514544637920379.png')
                .elemental().damage(1).cost(3).handle(() => ({ status: 111012 })),
            skill('霜华矢').description('{dealDmg}，对所有敌方后台角色造成2点[穿透伤害]。')
                .src('https://patchwiki.biligame.com/images/ys/d/de/d7vartodjuo8s7k0fkp6qsl09brzcvy.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/24/183046623/a4c1f60fc2461f2853edb4e765ba4262_6013693059397455292.png')
                .normal().damage(2).cost(5).handle(event => {
                    const { skill: { useCnt }, talent } = event;
                    return { pdmg: useCnt > 0 && talent ? 3 : 2 }
                }),
            skill('降众天华').description('{dealDmg}，对所有敌方后台角色造成1点[穿透伤害]，召唤【smn111011】。')
                .src('https://patchwiki.biligame.com/images/ys/f/fc/jwj2u3ksefltv5hz9y5zjz3p1p7f8n7.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/24/12109492/c6917b506b4c303677c6246ee11049f3_937074104802749278.png')
                .burst(3).burst(2, 'v3.7.0').damage(2).damage(1, 'v3.7.0').cost(3).handle(() => ({ summon: 111011, pdmg: 1 }))
        ),

    1102: () => hero(2).name('迪奥娜').offline('v2').maxHp(12).maxHp(10, 'v6.0.0', 'v2').mondstadt().cryo().bow()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/708ced07857094dd94314d65c9723360_8516852131632705389.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u63dbg/77a8563fd5083b309c14e2e89fd302d1.png')
        .normalSkill('猎人射术')
        .skills(
            skill('猫爪冻冻').description('{dealDmg}，生成【sts111021】。')
                .src('https://patchwiki.biligame.com/images/ys/1/1e/293bqkk7gcer933p14viqh445sdwqzf.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/24/195563531/fc7cc8ae1d95bc094e69b8f3c1c270f8_1908586115904037757.png')
                .elemental().damage(2).cost(3).handle(event => ({ status: [[111021, !!event.talent]] })),
            skill('最烈特调').description('{dealDmg}，治疗此角色2点，召唤【smn111023】。')
                .src('https://patchwiki.biligame.com/images/ys/3/3a/gltxegl17e1mwhv3z3xdakycst8h5sg.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/24/195563531/d749ae8a4ce1c2693106ef4a39430ff7_1792825158969730188.png')
                .burst(3).damage(1).cost(3).handle(() => ({ summon: 111023, heal: 2 }))
        ),

    1103: () => hero(3).name('凯亚').offline('v2').mondstadt().cryo().sword()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/161007a1aef385a3e9f4566702afef0b_7807393116480739426.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u060fg/4c4e0c95e68c8272388f781f38e2f410.png')
        .normalSkill('仪典剑术')
        .skills(
            skill('霜袭').description('{dealDmg}。')
                .src('https://patchwiki.biligame.com/images/ys/f/f6/bsd6rp5bwuwttd0pyo0ysn1dn39nesz.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/26/12109492/dbbef9e9d85229f503075f7b4ec5595a_1136270246875604440.png')
                .elemental().damage(3).cost(3),
            skill('凛冽轮舞').description('{dealDmg}，生成【sts111031】。')
                .src('https://patchwiki.biligame.com/images/ys/b/b0/ozcnrn13ft9p6pe7tsamhik8lnp1dbk.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/26/12109492/250999f269669660e4fd24bdf510a507_2074342926999471449.png')
                .burst(2).damage(1).cost(4).handle(() => ({ status: 111031 }))
        ),

    1104: () => hero(4).name('重云').offline('v1').maxHp(11).maxHp(10, 'v7.3.0', 'v1').liyue().cryo().claymore()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/5192016de21d9f10eb851387bdf2ef39_3201745536478119133.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u060fg/c369d7851e6a8bf25acf7c515fb62b10.png')
        .normalSkill('灭邪四式')
        .skills(
            skill('重华叠霜').description('{dealDmg}，生成【sts111041】。')
                .src('https://patchwiki.biligame.com/images/ys/9/95/l37dvsmjc6w2vpeue8xlpasuxwvdqga.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/26/12109492/90fe50a43ea7905773df4433d385e4d9_8501818730448316824.png')
                .elemental().damage(3).cost(3).handle(event => ({ status: [[111041, !!event.talent]] })),
            skill('云开星落').description('{dealDmg}。')
                .src('https://patchwiki.biligame.com/images/ys/0/01/5vyck7f9rpns92tfop3r41xr1aats4u.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/26/12109492/0bddb45b9d91fb892ddaf2e8eb1e04a8_1565971516954358022.png')
                .burst(3).damage(7).cost(3)
        ),

    1105: () => hero(5).name('神里绫华').offline('v1').maxHp(11).maxHp(10, 'v7.3.0', 'v1').inazuma().cryo().sword()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/755cad41d2f5d2cc97e7917ab53abd6a_8806486016418846297.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u060fg/ede96c5aba784f50bc86dc66e5b16b12.png')
        .normalSkill('神里流·倾')
        .skills(
            skill('神里流·冰华').description('{dealDmg}。')
                .src('https://patchwiki.biligame.com/images/ys/2/2b/loq6n32a0wpbs8cu4vji5iiyr5pxsui.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/26/12109492/da5da3bfc8c50c570b12b5410d0366d5_4795744347782351925.png')
                .elemental().damage(3).cost(3),
            skill('神里流·霜灭').description('{dealDmg}，召唤【smn111051】。')
                .src('https://patchwiki.biligame.com/images/ys/5/58/mcbp6hjwbi9pi7ux0cag1qrhtcod2oi.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/26/12109492/e590d8ed5ffda912275916a7885793e2_4175761153899718840.png')
                .burst(3).damage(4).cost(3).handle(() => ({ summon: 111051 })),
            skill('神里流·霰步').description('此角色被切换为「出战角色」时，附属【sts111052】，本回合下次「普通攻击」造成的伤害+1。（每回合2次）')
                .description('此角色被切换为「出战角色」时，附属【sts111052】。', 'v6.0.0')
                .src('https://patchwiki.biligame.com/images/ys/b/bf/35ci2ri2f4j1n844qgcfu6mltipvy6o.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/26/12109492/0e41ec30bd552ebdca2caf26a53ff3c4_7388012937739952914.png')
                .passive().perCnt(2).handle(event => {
                    const { hero: { talentSlot, heroStatus }, skill } = event;
                    const status: (number | [number, ...any[]])[] = [[111052, 1, +!!talentSlot]];
                    const isAddDmg = skill.perCnt > 0 && !heroStatus.has(111054);
                    if (isAddDmg) status.push(111054);
                    return { triggers: 'switch-to', status, exec: () => isAddDmg && skill.minusPerCnt() }
                })
        ),

    1106: () => hero(6).name('优菈').since('v3.5.0').offline('v2').maxHp(11).maxHp(10, 'v7.3.0', 'v2').mondstadt().cryo().claymore()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/02/27/12109492/4e77b64507209b6abb78b60b9f207c29_5483057583233196198.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u060fg/a3a5645e234da6457e28033a7418f63a.png')
        .normalSkill('西风剑术·宗室')
        .skills(
            skill('冰潮的涡旋').description('{dealDmg}，如果角色未附属【sts111061】，则使其附属【sts111061】。')
                .src('https://patchwiki.biligame.com/images/ys/8/8a/q921jjp73rov2uov6hzuhh1ncxzluew.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2023/02/04/12109492/7cd81d9357655d9c620f961bb8d80b59_6750120717511006729.png')
                .elemental().damage(3).damage(2, 'v7.3.0', 'v2').cost(3).handle(event => ({ status: isCdt(!event.hero.heroStatus.has(111061), 111061) })),
            skill('凝浪之光剑').description('{dealDmg}，召唤【smn111062】。')
                .src('https://patchwiki.biligame.com/images/ys/a/aa/1qme7ho5ktg0yglv8mv7a2xf0i7w6fu.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2023/02/04/12109492/c17312b62a4b4cf7a5d3cfe0cccceb9c_3754080379232773644.png')
                .burst(2).damage(2).cost(3).handle(() => ({ summon: 111062 }))
        ),

    1107: () => hero(7).name('申鹤').since('v3.7.0').offline('v4').liyue().cryo().polearm()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/40d8984c2bd2fda810f0170394ac2729_1971286688556670312.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u060fg/6d96a0d3974c54a772259e72f9335ee4.png')
        .normalSkill('踏辰摄斗')
        .skills(
            skill('仰灵威召将役咒').description('{dealDmg}，生成【sts111071】。')
                .src('https://patchwiki.biligame.com/images/ys/7/73/7826w7dfmnl3bypl1liwuqcu3907s7l.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/c7750c7dbf76e9e3dffa7df162028a4d_5325191736377199101.png')
                .elemental().damage(2).cost(3).handle(event => ({ status: [[111071, !!event.talent]] })),
            skill('神女遣灵真诀').description('{dealDmg}，召唤【smn111073】。')
                .src('https://patchwiki.biligame.com/images/ys/4/49/cquyhtfdkpk25f0sk3afsnb5j502yhk.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/89e2ed92b6352a5925652f421aaddbaa_7169125488313816137.png')
                .burst(2).damage(1).cost(3).handle(() => ({ summon: 111073 }))
        ),

    1108: () => hero(8).name('七七').since('v4.0.0').offline('v3').maxHp(12).maxHp(10, 'v7.1.0', 'v3').liyue().cryo().sword()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/08/12/258999284/e94e3710ff2819e5f5fd6ddf51a90910_7928049319389729133.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u060fg/c0bd5fd46a539c9d90b4f0470e26c154.png')
        .normalSkill('云来古剑法')
        .skills(
            skill('仙法·寒病鬼差').description('召唤【smn111081】。')
                .src('https://patchwiki.biligame.com/images/ys/2/26/jd1wryrgs25urbr57sq2xnqd4ftpziw.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/08/12/258999284/8ef482a027dfd52ec96e07ce452c38ce_2112371814644076808.jpg')
                .elemental().cost(3).handle(() => ({ summon: 111081 })),
            skill('仙法·救苦度厄').description('{dealDmg}，生成【sts111082】。')
                .src('https://patchwiki.biligame.com/images/ys/6/6c/p0xq33l7riqu49e0oryu8p1pjg6vzyb.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/08/12/258999284/fbf260ac04da9e7eafa3967cd9bed42c_824806426983130530.jpg')
                .burst(3).damage(3).cost(3).variables('talent', -1).handle(event => {
                    const { talent, heros, cmds, skill } = event;
                    if (talent && skill.variables.talent == -1) skill.variables.talent = 2;
                    const hidxs = heros.allHidxs({ isDie: true });
                    const isTalent = talent && skill.variables.talent > 0;
                    if (isTalent && hidxs.length) cmds.revive(2, hidxs);
                    return { status: 111082, exec: () => { isTalent && --skill.variables.talent } }
                })
        ),

    1109: () => hero(279).name('莱依拉').since('v4.3.0').offline('v4').sumeru().cryo().sword()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/12/258999284/94b1677048ddaa84ab735bb8f90c209d_3451890112016676238.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/8f522e8496dfdb2636a6eb273fa153b7.png')
        .normalSkill('熠辉轨度剑')
        .skills(
            skill('垂裳端凝之夜').description('生成【sts111091】和【sts111092】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/f4992b1b1ccc7488e72d044a689add90.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/12/258999284/752935b8ac76b044a14e788b146542d9_8202062186002160885.png')
                .elemental().cost(3).handle(() => ({ statusPre: [111091, 111092] })),
            skill('星流摇床之梦').description('{dealDmg}，召唤【smn111093】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/890bd4e04afaa53a01d52fc1087c8da7.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/12/258999284/e419e8855adc7d838639a2dacb3be165_5717426653880544475.png')
                .burst(2).damage(3).cost(3).handle(() => ({ summon: 111093 }))
        ),

    1110: () => hero(334).name('夏洛蒂').since('v4.5.0').maxHp(11).maxHp(10, 'v6.3.0', 'v4').fontaine(HERO_TAG.ArkhePneuma).cryo().catalyst()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/0bad00e61b01e543de83347130cab711_7623245668285687441.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/f8260dca225e3d4def208ce068673d7c.png')
        .normalSkill('冷色摄影律')
        .skills(
            skill('取景·冰点构图法').description('{dealDmg}，目标角色附属【sts111101】。')
                .src('https://patchwiki.biligame.com/images/ys/5/59/dzffxm3w1c8nanj1jt7vwoafxvetdbm.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/b6d86920e87c55dfbde7ca49052830f4_4249513964105684090.png')
                .elemental().damage(1).cost(3).handle(() => ({ statusOppo: 111101 })),
            skill('定格·全方位确证').description('{dealDmg}，治疗我方所有角色1点，召唤【smn111102】。')
                .src('https://patchwiki.biligame.com/images/ys/0/06/sg317tpcyew82aovprl39dfxavasbd4.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/e1d95cabb132d11c4fc412719e026aa6_3660966934155106231.png')
                .burst(2).damage(1).cost(3).handle(event => ({ heal: 1, hidxs: event.heros.allHidxs(), summon: 111102 }))
        ),

    1111: () => hero(363).name('莱欧斯利').since('v4.7.0').offline('v5').maxHp(11).maxHp(10, 'v6.6.0', 'v5').fontaine(HERO_TAG.ArkheOusia).cryo().catalyst()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/064e881b99d30a1ce455d16a11768a24_8173906534678189661.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/4a9641995fd67126ff2b1e0d0294db57.png')
        .normalSkill('迅烈倾霜拳')
        .skills(
            skill('冰牙突驰').description('{dealDmg}，本角色附属【sts111111】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/682e824a7cf31c433eabdf8f101592b1.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/2996ceb349568c064073978f3c45f419_3333678689971567936.png')
                .elemental().damage(2).cost(3).handle(() => ({ status: 111111 })),
            skill('黑金狼噬').description('{dealDmg}，生成【sts111112】。；【本角色在本回合中受到伤害或治疗每累计到2次时：】此技能少花费1个元素骰（最多少花费2个）。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/bfa34d0f6363c94bbc3e5a2164196028.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/02/258999284/1156bc48af506ea88c321bfc3e0de56a_8959649322241374469.png')
                .burst(3).damage(2).cost(3).handle(() => ({ status: 111112 })),
            skill('黑金狼噬').passive(true).handle(event => {
                const { skill: { perCnt }, skill } = event;
                return {
                    triggers: isCdt(perCnt < 4, ['getdmg', 'heal']),
                    minusDiceSkill: { skilltype3: [0, 0, Math.floor(perCnt / 2)] },
                    exec: () => skill.addPerCnt(),
                }
            })
        ),

    1112: () => hero(407).name('菲米尼').since('v5.0.0').offline('v5').fontaine(HERO_TAG.ArkhePneuma).fatui().cryo().claymore()
        .maxHp(11).maxHp(10, 'v7.3.0', 'v5')
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/08/27/258999284/edc282bd8955faa88895b23c4061a2f5_7931855952099336084.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u9b0pg/4c9e507d20691ab1f31c20ba0003b9a9.png')
        .normalSkill('洑流剑')
        .skills(
            skill('浮冰增压').description('{dealDmg}，若角色未附属【sts111121】，则使其附属【sts111121】。')
                .src('https://patchwiki.biligame.com/images/ys/d/d8/4w9vt1jcc6qhbza7awafyd70sxxs74l.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/08/27/258999284/631401634edd0a641a42a09722d82f09_6491825398627675961.png')
                .elemental().damage(2).cost(3).handle(event => {
                    const { hero: { heroStatus } } = event;
                    return { status: isCdt(!heroStatus.has(111121), 111121) }
                }),
            skill('猎影潜袭').description('{dealDmg}，本角色附属【sts111122】。')
                .src('https://patchwiki.biligame.com/images/ys/f/fe/95kd83tmndwc6ikoti7judkg0l1yyw1.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/08/27/258999284/4c548a11ba631ee6ccf70282d8af1718_5268158437550047138.png')
                .burst(2).damage(4).cost(3).handle(() => ({ status: 111122 }))
        ),

    1113: () => hero(432).name('罗莎莉亚').since('v5.2.0').maxHp(11).maxHp(10, 'v7.3.0').mondstadt().cryo().polearm()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/11/19/258999284/4d0f8a88e70da601b334197a6f76c08f_4323853645135590656.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u0263g/d7c932b74ce84dc5fec8c91155dca4b0.png')
        .normalSkill('教会枪术')
        .skills(
            skill('噬罪的告解').description('{dealDmg}，生成1层【sts111131】。（触发【sts111131】的效果时，会生成【sts111133】。）')
                .description('{dealDmg}，生成2层【sts111131】。（触发【sts111131】的效果时，会生成【sts111133】。）', 'v5.3.0')
                .src('https://patchwiki.biligame.com/images/ys/a/ac/2mx664lxxjofyc3dpqn0fv087g56rwi.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/11/17/258999284/71e41a887bf75f12f458ddaea87d1ae4_4540027086914779796.png')
                .elemental().damage(1).cost(3).handle((_, ver) => ({ statusPre: [[111131, isCdt(ver.gte('v5.3.0'), 1)]] })),
            skill('终命的圣礼').description('{dealDmg}，生成2层【sts111131】，召唤【smn111132】。')
                .src('https://patchwiki.biligame.com/images/ys/4/48/ms5styvozdm37zw7rvuduc0b66khtrt.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/11/17/258999284/9084652922b62c2033a0ac777811eb5c_1228859002995546833.png')
                .burst(2).damage(1).cost(3).handle(() => ({ statusPre: 111131, summon: 111132 }))
        ),

    1114: () => hero(477).name('茜特菈莉').since('v5.7.0').natlan().cryo().catalyst()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/18/258999284/1328319efbaf428574bec761c1cfe636_8215594796556604414.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6851f3bc/c14672813537ec7f5a9b7455e0ab08c4.png')
        .normalSkill('宿灵捕影')
        .skills(
            skill('霜昼黑星').description('{dealDmg}。自身进入【sts111141】，并获得1点「夜魂值」。生成1点【sts111142】和【sts111143】。（角色进入【sts111141】后不可使用此技能）')
                .src('https://patchwiki.biligame.com/images/ys/c/c9/82anvuwlko9jlztsdevhmg9r0hik446.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/06/18/258999284/b1d0e25e76b566167390330c5effc80e_4161361711767872548.png')
                .elemental().damage(1).damage(2, 'v6.2.0').cost(3).handle(({ hero: { heroStatus }, cmds }) => (
                    cmds.getStatus(111141).getNightSoul(), {
                        status: [111142, 111143],
                        isForbidden: heroStatus.has(STATUS_TYPE.NightSoul),
                    })),
            skill('诸曜饬令').description('{dealDmg}，对所有敌方后台角色造成1点[穿透伤害]。如可能，获得2点「夜魂值」。')
                .src('https://patchwiki.biligame.com/images/ys/3/3d/q2dsp3cno86nz4hqmhelua8t7039p0m.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/06/18/258999284/30e9d35220a7ae49e3f079842780de9e_7909253825080492582.png')
                .burst(2).damage(2).cost(3).handle(({ cmds }) => (cmds.getNightSoul(2), { pdmg: 1 })),
            skill('奥秘传唱').description('【我方进行[挑选]或造成元素反应伤害后：】如可能，获得1点「夜魂值」。（每回合1次）')
                .src('https://patchwiki.biligame.com/images/ys/f/fa/j91d90xnvel78ml29b5ggvgdobbtkiw.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/06/18/258999284/cad27b0e9146d4f1a743d5ae8a154aa2_6166204071621235420.png')
                .passive().handle(event => {
                    const { skill: { useCntPerRound }, hero: { heroStatus, hidx }, cmds, hasDmg } = event;
                    if (useCntPerRound > 0 || !heroStatus.has(111141)) return;
                    cmds.getNightSoul(1, hidx);
                    const triggers: Trigger[] = ['pick'];
                    if (hasDmg) triggers.push('elReaction', 'other-elReaction');
                    return { triggers }
                })
        ),

    1115: () => hero(533).name('爱可菲').since('v6.2.0').maxHp(11, 'v6.4.0').fontaine(HERO_TAG.ArkheOusia).cryo().polearm()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/9e04d801217c2e828a5f1a4e1a8477f0_2829659460750210968.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/692f7dc7/0074d47dbeefa4b467a56f02c7e9a14b.png')
        .normalSkill('后厨手艺')
        .skills(
            skill('低温烹饪').description('{dealDmg}，召唤【smn111151】。')
                .src('https://patchwiki.biligame.com/images/ys/8/8d/k6oqleep7ovtakr6vdo4ux75txswf24.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/79e50495b3877a64e45b4bb3de37dd7c_5076878668457312979.png')
                .elemental().damage(1).cost(3).handle(() => ({ summon: 111151 })),
            skill('花刀技法').description('{dealDmg}，治疗我方所有角色2点。')
                .src('https://patchwiki.biligame.com/images/ys/9/92/1jhkhnrrnueqljebyptqii3cs4jpxwk.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/7279cf48f2069f28f9c244603668ad4e_7049710180960428477.png')
                .burst(2).damage(1).cost(3).handle(({ heros }) => ({ heal: 2, hidxs: heros.allHidxs() })),
            skill('时时刻刻的即兴料理').description('战斗开始时，生成【crd111159】。')
                .src('https://patchwiki.biligame.com/images/ys/3/3f/i305nwa35n0zkiz2z2h399qn82lntun.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/799dba42a72ef8a1a251758fdb55baa2_2041351956466456003.png')
                .passive().handle(({ cmds }) => (cmds.getSupport(111159), { triggers: 'game-start' })),
        ),

    1116: () => hero(544).name('丝柯克').since('v6.3.0').spMaxEnergy(7).cosmicCalamity().cryo().sword()
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6966dcbb/792673111d3461580f1344757ed93abb.png',
            'https://act-upload.mihoyo.com/wiki-user-upload/2026/01/12/258999284/7244ae4292fef550204eaf8d087b5035_3553632365591858769.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6966dce3/54667f8409be4f7b9bcb35a958ffdfb8.png',
            '#Avatar_SkirkNew02')
        .normalSkill('极恶技·断')
        .skills(
            skill('极恶技·闪').description('获得2点*[蛇之狡谋]，生成手牌【crd111161】。（每回合1次）')
                .src('https://patchwiki.biligame.com/images/ys/9/9e/bbxug2pr5p2cl1fxmdmgqae2xdvghe2.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/01/12/258999284/404a493d3b7964a708c6cd5eab69343c_1955116646191902022.png')
                .elemental().cost(2).handle(event => {
                    const { cmds, skill: { useCntPerRound } } = event;
                    cmds.getEnergy(2, { isSp: true }).getCard(1, { card: 111161 });
                    return { isForbidden: useCntPerRound > 0 }
                }),
            allSkills[11163](),
            skill('理外之理').description('【hro】无法获得[充能]，改为可以积累*[蛇之狡谋]，最多7点。；【我方触发冻结/冰扩散/超导/冰结晶反应后：】生成手牌【crd111163】。（每回合3次）')
                .src('https://patchwiki.biligame.com/images/ys/8/85/3y86r70fb8dxlzx5kz929d2mc60r7lv.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/01/12/258999284/a2b8fba62b565fe8974be882752896d1_2070236635156012985.png')
                .passive().perCnt(3).handle(event => {
                    const { skill, cmds } = event;
                    if (skill.perCnt <= 0) return;
                    return {
                        triggers: [
                            'Frozen', 'elReaction-Anemo:Cryo', 'Superconduct', 'elReaction-Geo:Cryo',
                            'other-Frozen', 'other-elReaction-Anemo:Cryo', 'other-Superconduct', 'other-elReaction-Geo:Cryo',
                        ],
                        exec: () => {
                            cmds.getCard(1, { card: 111163 });
                            skill.minusPerCnt();
                        }
                    }
                })
        ).updateEnergyIcon((hero, energyCnt) => {
            const { spEnergy } = hero;
            const percnt = [100, 83, 70, 57, 44, 31, 20, 0];
            return [
                ['/image/sp-energy-1116/empty.png'],
                ['/image/sp-energy-1116/charged.png', `${percnt[spEnergy + Math.min(0, energyCnt)]}%`, `${percnt[spEnergy + Math.max(0, energyCnt)]}%`],
                [energyCnt < 0 ? 2 : +(energyCnt > 0)],
            ]
        }),

    1117: () => hero(555).name('米卡').since('v6.4.0').maxHp(11).maxHp(10, 'v7.3.0').mondstadt().cryo().polearm()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/1dd8c9d34d35efb1a229eed4f8584e8a_1723021599615540573.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/699e3484/0526b0bbfce91a818f1e583375e13111.png')
        .normalSkill('西风枪术·镝传')
        .skills(
            skill('星霜的流旋').description('{dealDmg}，生成【sts111171】。')
                .src('https://patchwiki.biligame.com/images/ys/9/9b/pved6ic89avudkd03st8uyhl9s0jxsi.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/de9d17bb1d5cf5224c6b547fbba77c2b_3911333309938261254.png')
                .elemental().damage(2).cost(3).handle(() => ({ status: 111171 })),
            skill('苍翎的颂愿').description('治疗我方所有角色1点，生成【sts111172】和【sts111176】。')
                .src('https://patchwiki.biligame.com/images/ys/6/62/tayyoxjc2aaerkgi5urlus6j12854vk.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/3b332d8afca0840bb389ab100490627b_1849286135454196117.png')
                .burst(2).cost(3).handle(event => ({ heal: 1, hidxs: event.heros.allHidxs(), status: [111172, 111176] })),
            skill('速射牵制').description('【自身使用技能后：】下次我方造成的[物理伤害]+1。（每回合2次）')
                .src('https://patchwiki.biligame.com/images/ys/5/55/t0s29b9x62ag7eoc86hwr52j4v4im7z.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/829e1287b033cd13966293beca779d2b_8476985699734096608.png')
                .passive().perCnt(2).handle(event => {
                    const { skill } = event;
                    if (skill.perCnt <= 0) return;
                    return { triggers: 'after-skill', status: 111173, exec: () => skill.minusPerCnt() }
                })
        ),

    1118: () => hero(643).name('洛恩').since('v7.4.0').mondstadt().cryo().polearm()
        .src('#')
        .avatar('#AvatarIcon_Lohen')
        .normalSkill('西风枪术·破誓')
        .skills(
            skill('奇兵诡出').description('本角色附属【sts111181】，并将1张【crd111184】加入手牌。')
                .src('#',
                    '')
                .elemental().cost(2).handle(({ cmds }) => (cmds.getCard(1, { card: 111184 }), { status: 111181 })),
            skill('裁罚遂成').description('{dealDmg}。')
                .src('#',
                    '')
                .burst(3).damage(6).cost(3)
        ),

    1201: () => hero(9).name('芭芭拉').offline('v1').maxHp(12).maxHp(10, 'v6.5.0', 'v1').mondstadt().hydro().catalyst()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/f3e20082ab5ec42e599bac75159e5219_4717661811158065369.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/e92854385a3584dbbbd087ee5c49c69d.png')
        .normalSkill('水之浅唱')
        .skills(
            skill('演唱，开始♪').description('{dealDmg}，召唤【smn112011】。')
                .src('https://patchwiki.biligame.com/images/ys/3/3d/dhyj1p18ghyyewzm8mrun808th2ula6.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/26/12109492/29a56a05d9f5b91ad6c19590afa4e44b_242169391927783668.png')
                .elemental().damage(1).cost(3).handle(() => ({ summon: 112011 })),
            skill('闪耀奇迹').description('治疗我方所有角色4点。')
                .src('https://patchwiki.biligame.com/images/ys/1/1f/mje4jhrya5ok36js3z6f5l8z2sfjg1n.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/26/12109492/03122bb05df17906af5f686ef8a6f2ba_4670328861321191920.png')
                .burst(3).cost(3).handle(event => ({ heal: 4, hidxs: event.heros.allHidxs() }))
        ),

    1202: () => hero(10).name('行秋').offline('v2').maxHp(11).maxHp(10, 'v7.3.0', 'v2').liyue().hydro().sword()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/e522e3d11a6de75d38264655a531adf2_137376333068857031.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/dcec68115a5ccddf72741a1d1cac0e0e.png')
        .normalSkill('古华剑法')
        .skills(
            skill('画雨笼山').description('{dealDmg}，本角色[附着水元素]，生成【sts112021】。')
                .src('https://patchwiki.biligame.com/images/ys/9/9f/n2lo8l7ov8w0bx2jwh5qcvmmflm8wbs.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/26/12109492/6ebbfb60e7eee60282022e0c935672dd_2463677033991737689.png')
                .elemental().damage(2).cost(3).handle(event => ({ status: [[112021, !!event.talent]], isAttach: true })),
            skill('裁雨留虹').description('{dealDmg}，本角色[附着水元素]，生成【sts112022】。')
                .src('https://patchwiki.biligame.com/images/ys/f/fb/rj85t7tm68l6y8yyuvryh2hagcz1g3b.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/26/12109492/c8eb10016106e63120b6b5c92fcb2a5e_1562905905897327561.png')
                .burst(2).damage(2).damage(1, 'v4.1.0').cost(3).handle(() => ({ status: 112022, isAttach: true }))
        ),

    1203: () => hero(11).name('莫娜').offline('v1').maxHp(11).maxHp(10, 'v7.3.0', 'v1').mondstadt().hydro().catalyst()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/b48dbc3857d34dac326ae26c8c6cf779_954386122796941241.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/0962d5ea36a7216959bd0becb32e8761.png')
        .normalSkill('因果点破')
        .skills(
            skill('水中幻愿').description('{dealDmg}，召唤【smn112031】。')
                .src('https://patchwiki.biligame.com/images/ys/4/41/fbfrg3ytuk388anpxvam5c28nf3n575.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/26/12109492/675b2ca2079729403ddaf84809171b53_3868880190025927848.png')
                .elemental().damage(1).cost(3).handle(() => ({ summon: 112031 })),
            skill('星命定轨').description('{dealDmg}，生成【sts112032】。')
                .src('https://patchwiki.biligame.com/images/ys/e/e7/lhrcsp8l0nalp24l55335y1b8pazt8b.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/26/12109492/9cd333219d9081547d9c8f3d16a5b7c3_530937262031086854.png')
                .burst(3).damage(4).cost(3).handle(() => ({ status: 112032 })),
            skill('虚实流动').description('【此角色为出战角色，我方执行「切换角色」行动时：】将此次切换视为「[快速行动]」而非「[战斗行动]」。（每回合1次）')
                .src('https://patchwiki.biligame.com/images/ys/1/12/j3lyz5vb4rhxspzbh9sl9toglxhk5d6.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/bc5c12ac6eb36b8d24f03864bf281b87_4261814317325062178.png')
                .passive().handle(event => ({ triggers: 'active-switch-from', isNotAddTask: true, isQuickAction: event.skill.useCntPerRound == 0 }))
        ),

    1204: () => hero(12).name('达达利亚').since('v3.7.0').offline('v3').fatui().hydro().bow()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/a892e95a4bfde50980ebda3eb93e0ea3_7272571451164412234.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/013727346ac991708abee93c3dca762a.png')
        .normalSkill('断雨')
        .skills(
            skill('魔王武装·狂澜').description('切换为【sts112042】，然后{dealDmg}，并使目标角色附属【sts112043】。')
                .description('切换为【sts112042】，然后{dealDmg}。', 'v4.1.0')
                .src('https://patchwiki.biligame.com/images/ys/c/ca/0jufd7tgnwppqkiwkkspioz1efhafbh.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/393b86b2158acd396af9fe09f9cd887c_8219782349327935117.png')
                .elemental().damage(2).cost(3).handle(event => ({
                    status: 112042,
                    statusOppo: 112043,
                    exec: () => event.hero.heroStatus.get(112041)?.dispose(),
                })),
            skill('极恶技·尽灭闪').description('依据【hro】当前所处状态，进行不同的攻击：；【远程状态·魔弹一闪】：{dealDmg}，返还2点[充能]，目标角色附属【sts112043】。；【近战状态·尽灭水光】：造成{dmg+2}点[水元素伤害]。')
                .description('依据【hro】当前所处状态，进行不同的攻击：；【远程状态·魔弹一闪】：{dealDmg}，返还2点[充能]，目标角色附属【sts112043】。；【近战状态·尽灭水光】：造成{dmg+3}点[水元素伤害]。', 'v4.1.0')
                .src('https://patchwiki.biligame.com/images/ys/3/3f/s2ril7y96ghgom0365u65uu1iq3hdoe.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/de5fd6fc3f4530233cba1774deea0706_8854785564582245062.png')
                .burst(3).damage(5).damage(4, 'v4.1.0').cost(3).handle((event, ver) => {
                    if (event.hero.heroStatus.has(112042)) return { addDmgCdt: ver.lt('v4.1.0') && !ver.isOffline ? 3 : 2 }
                    return { statusOppo: 112043, energy: 2 }
                }),
            skill('遏浪').description('战斗开始时，初始附属【sts112041】。；角色所附属的【sts112042】效果结束时，重新附属【sts112041】。')
                .src('https://patchwiki.biligame.com/images/ys/e/e6/s9urw8i8oidze3t6kgeivc054cg3ued.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/b32057264f488d0df6429a135d5ce3e5_4144919367463512201.png')
                .passive().handle(() => ({ triggers: ['game-start', 'revive'], status: 112041 }))
        ),

    1205: () => hero(13).name('珊瑚宫心海').since('v3.5.0').offline('v2').maxHp(12).maxHp(10, 'v5.5.0', 'v2').inazuma().hydro().catalyst()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/02/27/12109492/89d5a757e494bded4020080c075bf32e_3429989759479851369.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/a3d326e3d228b0a9413cc26893d20c60.png')
        .normalSkill('水有常形')
        .skills(
            skill('海月之誓').description('本角色[附着水元素]，召唤【smn112051】。')
                .src('https://patchwiki.biligame.com/images/ys/4/4a/3xnadr88l6sbo4vimaz67889y77nfz5.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2023/02/04/12109492/b366769c94d320e36f7ae259a68d8364_2006791096014715556.png')
                .elemental().cost(3).handle(() => ({ summon: 112051, isAttach: true })),
            skill('海人化羽').description('{dealDmg}，治疗我方所有角色1点，本角色附属【sts112052】。')
                .description('{dealDmg}，本角色附属【sts112052】。', 'v3.6.0')
                .src('https://patchwiki.biligame.com/images/ys/7/7a/a5apmahnio46pxnjy2ejzd7hgts9a7i.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2023/02/04/12109492/c9160408f2b03a1b2cedb046aa09f3be_3291666669631292065.png')
                .burst(2).damage(2).damage(3, 'v3.6.0').cost(3).handle((event, ver) => {
                    const { talent, summons, heros, cmds } = event;
                    const smn112051 = summons.get(112051);
                    const summon = isCdt<[number, number][]>((ver.gte('v4.2.0') || ver.isOffline) && talent && !smn112051, [[112051, 1]]);
                    cmds.getStatus(112052);
                    return {
                        summon,
                        heal: isCdt(ver.gte('v3.6.0') || ver.isOffline, 1),
                        hidxs: heros.allHidxs(),
                        exec: () => { talent && smn112051?.addUseCnt(true) }
                    }
                })
        ),

    1206: () => hero(14).name('神里绫人').since('v3.6.0').offline('v3').maxHp(11).maxHp(10, 'v6.3.0', 'v3').inazuma().hydro().sword()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/04/11/12109492/8abc91faf473b3d11fb53db32862737a_4252453982763739636.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/774d77ccc6fe33be0c5953238090d926.png')
        .normalSkill('神里流·转')
        .skills(
            skill('神里流·镜花').description('{dealDmg}，本角色附属【sts112061】。')
                .src('https://patchwiki.biligame.com/images/ys/5/5d/15a6f0hbhixe9lsimlem2brt4lmm4tg.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2023/03/28/12109492/7d59ca30b30a9c7fdccaab51f5f3ddb6_6887701647607769506.png')
                .elemental().damage(2).cost(3).handle(() => ({ status: 112061 })),
            skill('神里流·水囿').description('{dealDmg}，召唤【smn112062】。')
                .src('https://patchwiki.biligame.com/images/ys/6/66/ank1fvv2zp5ctqqmjhkciryr0v5aikl.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2023/03/28/12109492/1d3a5df815f4f5dbac3338448f2c1d22_7767414617660800462.png')
                .burst(2).burst(3, 'v4.1.0').damage(1).damage(3, 'v4.1.0').cost(3).handle(() => ({ summon: 112062 }))
        ),

    1207: () => hero(15).name('坎蒂丝').since('v3.8.0').offline('v2').maxHp(11).maxHp(10, 'v5.7.0', 'v2').sumeru().hydro().polearm()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/07/07/183046623/62c7b1917c4d60c69ca5ef0f011ab8f7_6753229827849116335.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/6dcba2a54e7f7f1df7951987eeed39f1.png')
        .normalSkill('流耀枪术·守势')
        .skills(
            skill('圣仪·苍鹭庇卫').description('本角色附属【sts112071】并[准备技能]：【rsk12074】。')
                .src('https://patchwiki.biligame.com/images/ys/b/b0/ay6ytf53eoh7q26tim9feavkmui7m67.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/07/07/183046623/b66a56151a7b1d1b554543bf5a5fcbe8_3742905607972259834.png')
                .elemental().cost(3).handle(() => ({ status: [112071, 112074] })),
            skill('圣仪·灰鸰衒潮').description('{dealDmg}，生成【sts112072】。')
                .src('https://patchwiki.biligame.com/images/ys/f/fc/ipi3ncx8dl44m9og51z6g72pu1mux41.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/07/07/183046623/65b29af9633d647a90b9ff0acd90d750_1308512450439952516.png')
                .burst(2).damage(2).cost(3).handle(({ talent }) => ({ status: [[112072, !!talent]] }))
        ),

    1208: () => hero(16).name('妮露').since('v4.2.0').offline('v4').sumeru().hydro().sword()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/11/04/258999284/c204ab1e33aa03f8b8936c5730408063_855558974512689147.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/1bd791ccee166f25f6c9526fa30628af.png')
        .normalSkill('弦月舞步')
        .skills(
            skill('七域舞步').description('{dealDmg}，如果队伍中包含‹2水元素角色›和‹7草元素角色›且不包含其他元素的角色，就生成【sts112081】。')
                .src('https://patchwiki.biligame.com/images/ys/7/70/eou9puc088y2tptuyz5obaecxu4mlwe.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/11/04/258999284/dda23813ac8a901419da3fcfe5fdcdd3_1625330009471386599.png')
                .elemental().damage(3).cost(3).handle(event => {
                    if (!event.heros.hasOnlyElements(ELEMENT_TYPE.Hydro, ELEMENT_TYPE.Dendro)) return;
                    return { statusPre: 112081 }
                }),
            skill('浮莲舞步·远梦聆泉').description('{dealDmg}，目标及下一个角色附属【sts112083】。')
                .description('{dealDmg}，目标角色附属【sts112083】。', 'v5.6.0')
                .src('https://patchwiki.biligame.com/images/ys/e/e4/g0jxv4e1j04516p1lse7kbmq9e169o4.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/11/04/258999284/d90ebd60eb4eb78a42d0f2f95cab33fc_4581262526420283887.png')
                .burst(2).damage(2).cost(3).handle((event, ver) => {
                    return { statusOppo: 112083, hidxs: isCdt(ver.gte('v5.6.0') || ver.isOffline, event.eheros.allHidxs({ limit: 2 })) }
                })
        ),

    1209: () => hero(280).name('夜兰').since('v4.3.0').offline('v4').maxHp(11).maxHp(10, 'v6.4.0', 'v4').liyue().hydro().bow()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/05/258999284/5e7cb3adbfd464b00dbc707f442fe96d_6990020566246221581.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/7c33c2830e1d5dba89d671e18b507f23.png')
        .normalSkill('潜形隐曜弓')
        .skills(
            skill('萦络纵命索').description('{dealDmg}，此角色的【sts112091】层数+2。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/3fdd9553568d44d74d9719f3231b6a8d.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/05/258999284/3ed2b13a1d082aa48aadf38b12f2c0d4_7432676773939994875.png')
                .elemental().damage(3).cost(3).handle(() => ({ status: [[112091, 2]] })),
            skill('渊图玲珑骰').description('{dealDmg}，生成【sts112092】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/b77306b0f53c2bfc141ccb93f866374d.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/05/258999284/8ef70a485219c07361bcfa62d01198a3_6128235753822442226.png')
                .burst(3).damage(3).damage(1, 'v4.6.1').cost(3).handle(() => ({ status: 112092 })),
            skill('破局').description('战斗开始时，初始附属【sts112091】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/9d80088a6e6cb7f8913f3bc14e6f48ab.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/05/258999284/3d521526d51c8e9b090a046c0187ace9_6247094106411719876.png')
                .passive().handle(() => ({ triggers: ['game-start', 'revive'], status: 112091 }))
        ),

    1210: () => hero(335).name('那维莱特').since('v4.5.0').offline('v5').maxHp(11).maxHp(10, 'v5.7.0', 'v5').fontaine(HERO_TAG.ArkhePneuma).hydro().catalyst()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/86e0474f40841fbc5faff7870fe9cd0c_8511334021456599978.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/eac3491b067897444fbedb6a9a3e58ad.png')
        .normalSkill('如水从平')
        .skills(
            skill('泪水啊，我必偿还').description('{dealDmg}，角色附属【sts112101】。')
                .src('https://patchwiki.biligame.com/images/ys/7/78/l63dicjkhcq42evmggc34tdr97rsc29.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/02/28/258999284/472b87458851b9cf53d0bbe34596e076_7997139213955787355.png')
                .elemental().damage(2).cost(3).handle(() => ({ status: 112101 })),
            skill('潮水啊，我已归来').description('{dealDmg}，对所有后台敌人造成1点[穿透伤害]，生成[可用次数]为2的【sts112101】。')
                .src('https://patchwiki.biligame.com/images/ys/3/34/f74fkdp404dawd3hcptki3v7yaw6ydg.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/02/28/258999284/31a30f1436a733695fc91d1248c157e1_6560934694291577179.png')
                .burst(2).damage(2).cost(3).handle(() => ({ pdmg: 1, status: [[112101, 2]] }))
        ),

    1211: () => hero(364).name('芙宁娜').since('v4.7.0').offline('v5').maxHp(12).maxHp(10, 'v6.2.0', 'v5').fontaine(HERO_TAG.ArkheOusia).hydro().sword()
        .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/e958e09d88022d4a18633be9bf51b399.png',
            'https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/fa0204761d8dae8b0dbaac46a494752f.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/e330408cba4b278428656f4e5c7a8915.png',
            '#AvatarIcon_FurinaOusia')
        .normalSkill(skill => skill('独舞之邀').description('；【每回合1次：】如果手牌中没有【crd112113】，则生成手牌【crd112113】。')
            .perCnt(1).handle(event => {
                const { skill, hcards, cmds } = event;
                if (skill.perCnt <= 0 || hasObjById(hcards, 112113)) return;
                cmds.getCard(1, { card: 112113 });
                return { exec: () => skill.minusPerCnt() }
            }))
        .skills(
            allSkills[12112](),
            skill('万众狂欢').description('{dealDmg}，生成【sts112114】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/41d5043a50d5e8617dfa47e1a21aa25c.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/03/258999284/808b53862627bda5900f820650997a77_3050208693053163874.png')
                .burst(2).damage(2).cost(4).handle(() => ({ status: 112114 })),
            skill('始基力：圣俗杂座').id(12115).description('战斗开始时，生成手牌【crd112113】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/02b8738828b4ce238059cd8d47a56267.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/03/258999284/5ee50826cdd9cb5c1d48d55b04f84aa1_187435207931585226.png')
                .passive().handle(({ cmds }) => (cmds.getCard(1, { card: 112113 }), { triggers: 'game-start' }))
        ),

    1213: () => hero(433).name('希格雯').since('v5.2.0').maxHp(12).maxHp(10, 'v5.5.0').fontaine(HERO_TAG.ArkheOusia).hydro().bow()
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_card_face_u0263g/8abf0e180b4dad16808966a1995ab08e.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u0263g/2576f665c6de5e7cc3c16ce1773f90e8.png')
        .normalSkill('靶向治疗')
        .skills(
            skill('弹跳水疗法').description('生成1张【crd112131】，将其置于我方牌库顶部第3张牌的位置，本角色附属3层【sts122】。（触发【crd112131】的效果后，会生成【crd112132】并置入对方牌库\\；触发【crd112132】的效果后，会生成【crd112133】并置入我方牌库）')
                .src('https://patchwiki.biligame.com/images/ys/c/cb/ds8xetx81vimcqf1iplwz39bcocnaom.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/11/18/258999284/f19c7aee67405f75ab2232607be81ea8_369892106478425408.png')
                .elemental().cost(3).handle(({ cmds }) => (cmds.addCard(1, 112131, { addTo: 3 }), { status: [[122, 3]] })),
            skill('过饱和心意注射').description('{dealDmg}，然后[准备技能]：【rsk12135】。')
                .src('https://patchwiki.biligame.com/images/ys/a/a8/lb2b4b7sa7rdl2ykmlhk7jwmi6a53i6.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/11/18/258999284/dcbf94bb5239ad88636d33ab552a9e80_4185011562027950809.png')
                .burst(2).damage(2).cost(3).handle(() => ({ status: 112134 })),
            skill('细致入微的诊疗').description('我方角色所附属的【sts122】被完全移除后，该角色获得1点额外最大生命值。（对每名角色最多生效3次）；【我方切换到本角色时：】如果我方场上存在【sts112101】，则使其[可用次数]-1，本角色获得1点[充能]。')
                .src('https://patchwiki.biligame.com/images/ys/5/55/m43lxh8gyu0yaq70sczycvsk9sforzc.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/11/18/258999284/8a6a3792e47546b5ec81ee636445c4d8_6392784692082623561.png')
                .passive().handle(event => {
                    const { hero, heros, combatStatus, trigger, cmds } = event;
                    const triggers: Trigger[] = ['game-start'];
                    if (trigger == 'game-start') cmds.getStatus(112136, { hidxs: heros.allHidxs() });
                    if (trigger == 'switch-to' && combatStatus.has(112101) && !hero.isFullEnergy) {
                        triggers.push('switch-to');
                        cmds.getEnergy(1, { hidxs: hero.hidx });
                    }
                    return {
                        triggers,
                        isNotAddTask: trigger == 'game-start',
                        exec: () => {
                            if (trigger != 'switch-to') return;
                            const sts112101 = getObjById(combatStatus, 112101);
                            if (sts112101?.minusUseCnt() == 0) sts112101.type.length = 0;
                        }
                    }
                })
        ),

    1214: () => hero(444).name('玛拉妮').since('v5.3.0').natlan().hydro().catalyst()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/12/31/258999284/1088c1bedbeeba3217e8ae968bad7191_4305921354282696376.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u502gh/751d43f3f0f8c0c7ff15116b7a6286c8.png')
        .normalSkill('降温处理')
        .skills(
            skill('踏鲨破浪').description('自身附属【crd112142】，然后进入【sts112141】，并获得2点「夜魂值」。（角色进入【sts112141】后不可使用此技能）')
                .src('https://patchwiki.biligame.com/images/ys/c/cf/6st36uogdsny0hmvb5j4uqh1i9lj27n.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/12/31/258999284/c0769da88723a8460722bf3f9b45a36d_6871593320341772759.png')
                .elemental().cost(2).handle(({ hero: { heroStatus }, cmds }) => (
                    cmds.getStatus(112141).getNightSoul(2), {
                        equip: 112142,
                        isForbidden: heroStatus.has(STATUS_TYPE.NightSoul),
                    })),
            skill('爆瀑飞弹').description('{dealDmg}，召唤【smn112144】。')
                .src('https://patchwiki.biligame.com/images/ys/2/20/deylgtgmao0abaizxdec4d3ya8ivhoq.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/12/31/258999284/ef6e70eabb280577276038ef5de4b953_998934977401309909.png')
                .burst(2).damage(2).cost(3).handle(() => ({ summon: 112144 })),
        ),

    1215: () => hero(570).name('塔利雅').since('v6.5.0').maxHp(12).maxHp(10, 'v7.3.0').mondstadt().hydro().sword()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/09/80663279/bc99a9444bf70a760e7633830ecfcd90_703407404707934753.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/69d58cbe/3d819990ea80ea82815395ae7d0fef32.png')
        .normalSkill('西风剑术·祭仪')
        .skills(
            skill('圣浸的礼典').description('{dealDmg}，生成【sts112152】。')
                .src('https://patchwiki.biligame.com/images/ys/d/dd/0t8fk9q9l0zuosvjodzwzouqb4962s3.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/04/09/80663279/3c1850e116b0f80d811562d703c4b198_4087077675870347000.png')
                .elemental().damage(2).cost(3).handle(() => ({ status: 112152 })),
            skill('纯耀的祷咏').description('{dealDmg}，生成2层【sts203】和2层【sts112151】。')
                .src('https://patchwiki.biligame.com/images/ys/7/77/a8pbhop52civsckh4tqcevyg8f2bsfv.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/04/09/80663279/dc26fdb19ee55b08615725a19587b6e5_8747152806504774179.png')
                .burst(2).damage(2).cost(3).handle(() => ({ status: [[203, 2], 112151] }))
        ),

    1216: () => hero(571).name('爱诺').since('v6.5.0').nodkrai().hydro().claymore()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/09/80663279/0a36fe532f561960a6d322240ad1efb5_2920976328061516355.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/69d58cbe/751c2a66dfbd3fb158870012ff33b364.png')
        .normalSkill('敲打修理法')
        .skills(
            skill('妙思捕手').description('{dealDmg}，生成1层【sts170】。如果手牌中有卡牌具有【sts206】，则改为造成{dmg+1}点[水元素伤害]。')
                .src('https://patchwiki.biligame.com/images/ys/1/1c/a9s0uwer9bjqygesr4neep897bzjfua.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/04/09/80663279/5a3cfa5c1b98957179502d7afe817875_5236060972182232136.png')
                .elemental().damage(2).cost(3).handle(({ hcards }) => ({ status: 170, addDmgCdt: +hcards.some(c => c.hasAttachment(206)) })),
            skill('精密水冷仪').description('{dealDmg}，召唤【smn112161】。')
                .src('https://patchwiki.biligame.com/images/ys/7/7f/5l2otwb7pe2glpa2wxtl5kuy1rpfghj.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/04/09/80663279/e9a8ef22e31beb757d2842181fd4515f_2004790559202312239.png')
                .burst(2).damage(2).cost(3).handle(() => ({ summon: 112161 })),
            skill('模块式高效运作').description('【我方卡牌被赋予〖sts206〗时：】如果我方场上存在【smn112161】，则使其[可用次数]+1，否则自身获得1点[充能]。（每回合1次）')
                .src('https://patchwiki.biligame.com/images/ys/7/7e/31lctnn4um227b9lmja5m6ndg1ocexa.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/04/09/80663279/5b3e65c21e663a2e662181046b8af66a_6215754318127711453.png')
                .passive().perCnt(1).handle(event => {
                    const { skill, summons, cmds, hidx, source } = event;
                    if (source != 206 || skill.perCnt <= 0) return;
                    if (summons.has(112161)) cmds.addUseCnt({ summon: 112161, ignoreMax: true });
                    else cmds.getEnergy(1, { hidxs: hidx });
                    return { triggers: 'get-status', exec: () => skill.minusPerCnt() }
                })
        ),

    1217: () => hero(620).name('哥伦比娅').since('v7.1.0').nodkrai().hydro().catalyst()
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6ab3168d/4efc04e0d956ce3dc94ea9d1b5cd2a1f.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6ab31694/5b79a7f688ef8cba6e67d099886a6e61.png')
        .normalSkill(skill => skill('月露泼降').description('；本局游戏中，敌方累计受到4次月曜反应后，如果我方手牌中存在附着有【sts202】的卡牌，则将随机1张附着有【sts202】的手牌置于牌组顶，然后再造成1点[草元素伤害]。（每回合1次）')
            .description('；本局游戏中，敌方累计受到3次月曜反应后，如果我方手牌中存在附着有【sts202】的卡牌，则将随机1张附着有【sts202】的手牌置于牌组顶，然后再造成1点[草元素伤害]。（每回合1次）', 'v7.3.0')
            .perCnt(1).handle((event, ver) => {
                const { skill, hero: { skills: [, , , , { variables: { useCnt } }] }, hcards, cmds, random } = event;
                cmds.attack();
                if (useCnt < (ver.lt('v7.3.0') ? 3 : 4)) return;
                const cards = hcards.filter(c => c.hasAttachment(202));
                if (skill.perCnt <= 0 || cards.length == 0) return;
                cmds.putCard({ card: random(cards), isOnPileTop: true }).attack(1, DAMAGE_TYPE.Dendro);
                return { exec: () => skill.minusPerCnt() }
            }))
        .skills(
            skill('万古潮汐').description('{dealDmg}，生成【sts112172】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6966dce5/771809f16437a2c4960f564f0f199057.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/09/23/258999284/ffa65905d494703101bcd1c741f5f74b_4792537100864195414.png')
                .elemental().damage(1).cost(3).handle(() => ({ status: 112172 })),
            skill('她的乡愁').description('{dealDmg}，生成【sts112171】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6ab31695/a02527df30931a59aeca6786d5359025.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/09/23/258999284/b4fac3acc97d574a2f7e7fbd29bbcb0a_34821408158787436.png')
                .burst(3).damage(3).cost(3).handle(() => ({ status: 112171 })),
            skill('月兆祝赐·借汝月光').description('本局游戏中，敌方受到‹2›‹4›【感电反应】/‹2›‹7›【绽放反应】/‹2›‹6›【结晶（水）反应】时，改为[月感电]/[月绽放]/[月结晶]反应。；【行动阶段开始时：】我方获得一层【sts112174】。')
                .description('本局游戏中，敌方受到‹2›‹4›【感电反应】/‹2›‹7›【绽放反应】/‹2›‹6›【结晶（水）反应】时，改为[月感电]/[月绽放]/[月结晶]反应。；敌方受到[月感电]/[月绽放]/[月结晶]反应后：造成1点[雷元素伤害]/[草元素伤害]/[岩元素伤害]。（每回合1次）', 'v7.3.0')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6ab31695/10343c2bc7dbdf8e6e13e93161133bea.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/09/23/258999284/94df63297b80db475d5943461f3a9dd5_4188762436618572044.png')
                .passive().perCnt(1).handle((event, ver) => {
                    const { skill, trigger, playerInfo, cmds } = event;
                    if (trigger == 'game-start') {
                        playerInfo.isLunarElectroCharged = true;
                        playerInfo.isLunarBloom = true;
                        playerInfo.isLunarCrystallize = true;
                        return { triggers: trigger, isNotAddTask: true }
                    }
                    if (ver.gte('v7.3.0')) return { triggers: 'phase-start', status: 112174 }
                    if (skill.perCnt <= 0) return;
                    if (trigger == 'LunarElectroCharged-oppo') cmds.attack(1, DAMAGE_TYPE.Electro);
                    else if (trigger == 'LunarBloom-oppo') cmds.attack(1, DAMAGE_TYPE.Dendro);
                    else if (trigger == 'LunarCrystallize-oppo') cmds.attack(1, DAMAGE_TYPE.Geo);
                    return {
                        triggers: ['LunarElectroCharged-oppo', 'LunarBloom-oppo', 'LunarCrystallize-oppo'],
                        exec: () => skill.minusPerCnt(),
                    }
                }),
            skill().passive(true).handle(() => ({ triggers: 'get-elReaction-Lunar-oppo' }))
        ),

    1301: () => hero(17).name('迪卢克').offline('v1').mondstadt().pyro().claymore()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/62a4fe60bee58508b5cb8ea1379bc975_5924535359245042441.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/844c962c95ae1dfe1b3b14cafdb277c3.png')
        .normalSkill('淬炼之剑')
        .skills(
            skill('逆焰之刃').description('{dealDmg}。每回合第三次使用本技能时，伤害+2。')
                .src('https://patchwiki.biligame.com/images/ys/e/ef/e4f6sb7ammsholnhufv95kmtfozj9fs.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/7651d152d160362e7c75ce224f92298c_5143713055633145888.png')
                .elemental().damage(3).cost(3).handle(event => ({ addDmgCdt: isCdt(event.skill.useCntPerRound == 2, 2) })),
            skill('黎明').description('{dealDmg}，本角色附属【sts113011】。')
                .src('https://patchwiki.biligame.com/images/ys/5/58/6jikt2165rekj99qwm3999hb6qsy04o.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/25bdbe8a9495cdc4f48c2a223d06fac1_8334072998945792701.png')
                .burst(3).damage(8).cost(4).handle(() => ({ status: 113011 }))
        ),

    1302: () => hero(18).name('香菱').offline('v1').maxHp(12).maxHp(10, 'v7.3.0', 'v1').liyue().pyro().polearm()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/db00cd121173cb6fcfefcd2269fffe8d_3134519584249287466.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/1606f568f0bf22d9e9a1758a5f599643.png')
        .normalSkill('白案功夫')
        .skills(
            skill('锅巴出击').description('召唤【smn113021】。')
                .src('https://patchwiki.biligame.com/images/ys/e/e0/ioytpg3b208mckx76izeidcojyybs0g.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/eff41796c703a21e367766cd96ccfefc_4096903365398601995.png')
                .elemental().cost(3).handle(event => ({ summon: 113021, addDmgCdt: isCdt(!!event.talent, 1) })),
            skill('旋火轮').description('{dealDmg}，生成【sts113022】。')
                .src('https://patchwiki.biligame.com/images/ys/8/8f/abxrclvx2nuyo4rsvbq1rxlcb2vcqh6.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/c324cd014801eaea70ee05529d9ba3ff_2574087438784210727.png')
                .burst(2).damage(3).damage(2, 'v3.8.0').cost(4).handle(() => ({ status: 113022 }))
        ),

    1303: () => hero(19).name('班尼特').offline('v4').mondstadt().pyro().sword()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/d89f82644792213864d7882f1e6a6d57_6202328605123550683.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/f16f7127bb6cad2295ff249d3414b497.png')
        .normalSkill('好运剑')
        .skills(
            skill('热情过载').description('{dealDmg}。')
                .src('https://patchwiki.biligame.com/images/ys/9/94/n851q7f1jehvs60c7lywx72vz6thjyi.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/4e4211389dbbc941630ae7a29ad01fe8_82456441478642234.png')
                .elemental().damage(3).cost(3),
            skill('美妙旅程').description('{dealDmg}，生成【sts113031】。')
                .src('https://patchwiki.biligame.com/images/ys/1/13/avxfgtbz3r8qu7zk71dcr8kk3e949zi.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/6cdff59fc3701119002ab7cb38157a2c_8058649649755407178.png')
                .burst(2).damage(2).cost(4).handle(event => ({ status: [[113031, !!event.talent]] }))
        ),

    1304: () => hero(20).name('安柏').since('v3.7.0').offline('v2').maxHp(12).maxHp(10, 'v6.0.0', 'v2').mondstadt().pyro().bow()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/915473ac6c13d0bea16d141adca38359_823004675460920277.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/6aedca19a0357e653046e151d4796835.png')
        .normalSkill('神射手')
        .skills(
            skill('爆炸玩偶').description('召唤【smn113041】。')
                .src('https://patchwiki.biligame.com/images/ys/4/47/52p9ytkmov9g5ms8mzzovuc4tzya3nl.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/36e0f7549a2676d340220d9b0da2e037_4582096687507723724.png')
                .elemental().cost(3).handle(() => ({ summon: 113041 })),
            skill('箭雨').description('{dealDmg}，对所有敌方后台角色造成2点[穿透伤害]。')
                .src('https://patchwiki.biligame.com/images/ys/9/91/jbwgghhm13093k7uyxazjkmigmsq6zj.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/cae15535936cce8934a1c0a2330e69ac_2372376468187258300.png')
                .burst(2).damage(2).cost(3).handle(() => ({ pdmg: 2 }))
        ),

    1305: () => hero(21).name('宵宫').offline('v3').inazuma().pyro().bow()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/0ab761b86c16f0c1f8088132e488d641_2788225354118870949.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/f6230c2cdf9f915b6297d0782e6510ad.png')
        .normalSkill('烟火打扬')
        .skills(
            skill('焰硝庭火舞').description('本角色附属【sts113051】。（此技能不产生[充能]）')
                .src('https://patchwiki.biligame.com/images/ys/4/4d/nxz4yj425tcxv3bevn05eu33wrqv2jr.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/cec17a1d299dd83a96a4e2e791a21da4_3223499260532391975.png')
                .elemental().cost(1).energy(-1).handle(event => ({ status: [[113051, !!event.talent]] })),
            skill('琉金云间草').description('{dealDmg}，生成【sts113052】。')
                .src('https://patchwiki.biligame.com/images/ys/2/22/p14o20u95t6u0b4hngqf8hhku0r1krx.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/938ac8f32d0998f3c896b862d0791b56_7334292135415645740.png')
                .burst(3).burst(2, 'v3.4.0').damage(3).damage(4, 'v3.8.0').damage(3, 'v3.4.0').cost(3).cost(4, 'v3.8.0').cost(3, 'v3.4.0')
                .handle(() => ({ status: 113052 }))
        ),

    1306: () => hero(22).name('可莉').since('v3.4.0').offline('v5').mondstadt().pyro().catalyst()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/01/16/12109492/69fb352f7c86836d42648a2bd9c61773_8899766719245799680.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/e5f16924297448c8ac7d582da6f4fe34.png')
        .normalSkill('砰砰')
        .skills(
            skill('蹦蹦炸弹').description('{dealDmg}，本角色附属【sts113061】。')
                .src('https://patchwiki.biligame.com/images/ys/9/99/eqni0xudmuxvbflx6kviz8l793fju23.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/12/09/12109492/4409746db70c242861fb0a6addafd850_1072795968508012901.png')
                .elemental().damage(3).cost(3).handle(event => ({ status: [[113061, !!event.talent]] })),
            skill('轰轰火花').description('{dealDmg}，在对方场上生成【sts113063】。')
                .src('https://patchwiki.biligame.com/images/ys/2/28/s88qf6z943kpscss1oye99kmccz2y10.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2023/01/18/12109492/3f4f659ff99b2435aa3662f4d17d537d_4727800863330247216.png')
                .burst(3).damage(3).cost(3).handle(() => ({ statusOppo: 113063 }))
        ),

    1307: () => hero(23).name('胡桃').since('v3.7.0').offline('v2').maxHp(12).maxHp(10, 'v5.5.0', 'v2').liyue().pyro().polearm()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/fb95dbcb2f4ad804f1c3bbe767c3595e_5336167659518462076.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/ada775c7d535074ed9b2b77ec3070978.png')
        .normalSkill('往生秘传枪法')
        .skills(
            skill('蝶引来生').description('本角色附属【sts113071】。')
                .src('https://patchwiki.biligame.com/images/ys/f/f3/0g43qqxknh3k0v6j7b6q4u6jl5hfbee.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/de4fd19b85ccff272b9a4c98ca3812a6_2552949834321842909.png')
                .elemental().cost(2).handle(() => ({ status: 113071 })),
            skill('安神秘法').description('{dealDmg}，治疗自身2点。如果本角色生命值不多于6，则造成的伤害和治疗各+1。')
                .src('https://patchwiki.biligame.com/images/ys/b/b0/cpmmff7d7wctcaepp47ix06vprvpsrs.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/e2a7845bb7627390caddc5aebee27b65_4410957076093902563.png')
                .burst(3).damage(4).cost(3).handle(event => {
                    const isHp6 = event.hero.hp <= 6;
                    return { heal: isHp6 ? 3 : 2, addDmgCdt: isCdt(isHp6, 1) }
                })
        ),

    1308: () => hero(24).name('烟绯').since('v3.8.0').offline('v3').liyue().pyro().catalyst()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/07/07/183046623/df1805ae68d4dee99369058360f397cd_6712537786885000576.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/c3cba1bf2d63f748a32392d259264ccc.png')
        .normalSkill('火漆印制')
        .skills(
            skill('丹书立约').description('{dealDmg}，本角色附属【sts113081】。')
                .src('https://patchwiki.biligame.com/images/ys/4/4d/c4zvyjyfmjxif0axdrokruczxky5dc7.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/07/07/183046623/649b9c9adf75bb1dd7606c75bc0589c1_3860785563340483833.png')
                .elemental().damage(3).cost(3).handle(() => ({ status: 113081 })),
            skill('凭此结契').description('{dealDmg}，本角色附属【sts113081】和【sts113082】。')
                .src('https://patchwiki.biligame.com/images/ys/b/b0/iike33982frep1bmhcdj0juxpcidqey.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/07/07/183046623/d135e7fc5ac836105a3f8bfb22ef346e_6469409230143043569.png')
                .burst(2).damage(4).damage(3, 'v6.3.0', 'v3').cost(3).handle(() => ({ status: [113081, 113082] }))
        ),

    1309: () => hero(25).name('迪希雅').since('v4.1.0').offline('v4').maxHp(12).maxHp(10, 'v7.3.0', 'v4').sumeru().eremite().pyro().claymore()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/09/22/258999284/9865ac83f483b177c63e99360305dc28_7940275616970367103.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/1f1ecf33ab6dba84c36880f7c92e8e54.png')
        .normalSkill('拂金剑斗术')
        .skills(
            skill('熔铁流狱').description('召唤【smn113093】\\；如果已存在【smn113093】，就先造成{dmg+1}点[火元素伤害]。')
                .src('https://patchwiki.biligame.com/images/ys/8/8c/k583v0pci7akj1fbcin40ogho11mxzr.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/09/22/258999284/b590f6bfaf00c68987b204aa33e937aa_4421699992460567189.png')
                .elemental().cost(3).handle(({ summons }) => ({ summon: 113093, addDmgCdt: isCdt(summons.has(113093), 1) })),
            skill('炎啸狮子咬').description('{dealDmg}，然后[准备技能]：【rsk13095】。')
                .src('https://patchwiki.biligame.com/images/ys/7/7f/ap84alhaz0b3jc9uh4e2nl84at46do1.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/09/22/258999284/d4af1c58efe84398677b12a796a10091_49820199465503907.png')
                .burst(2).damage(3).cost(4).handle(() => ({ status: 113092 }))
        ),

    1310: () => hero(281).name('林尼').since('v4.3.0').offline('v5').fontaine(HERO_TAG.ArkhePneuma).fatui().pyro().bow()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/e0cc3a4602a418aaebb0855ad147f91e_261319803814200678.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/45a1a4f44d1f5af987980c5079085392.png')
        .normalSkill('迫牌易位式')
        .skills(
            skill('隐具魔术箭').description('{dealDmg}，召唤【smn113101】，累积1层【sts113102】。；如果本角色生命值至少为6，则对自身造成1点[穿透伤害]。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/1d65a51c36eca7169247316ff7e14a89.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/5e46c170e7ce41c20bf76c27c4a16d89_689217131128119675.png')
                .normal().damage(2).cost(3).handle(event => ({ pdmgSelf: isCdt(event.hero.hp >= 6, 1), summon: 113101, status: 113102 })),
            skill('眩惑光戏法').description('{dealDmg}。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/f86fcf037ad32d9973e84673f33f2b2b.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/22ed66987bb301d836569cf8fd4fc845_378167615829921519.png')
                .elemental().damage(3).cost(3),
            skill('大魔术·灵迹巡游').description('{dealDmg}，召唤【smn113101】，累积1层【sts113102】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/9859ed5f65f53d9fb21c11b2a6df50d8.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/6d91a8911290da444b67711806a75a56_5602716403383894799.png')
                .burst(2).damage(3).cost(3).handle(() => ({ summon: 113101, status: 113102 }))
        ),

    1311: () => hero(319).name('托马').since('v4.4.0').offline('v3').maxHp(12).maxHp(10, 'v6.3.0', 'v3').inazuma().pyro().polearm()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/25/258999284/a21241c40833d2aee5336ae8fdd58c41_7254789917363324478.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/23fd1154d3898bf8082c562634250f8d.png')
        .normalSkill('迅破枪势')
        .skills(
            skill('烈烧佑命之侍护').description('{dealDmg}，生成【sts113111】。')
                .src('https://patchwiki.biligame.com/images/ys/6/6a/s3cppco85ykmlq1xuqfqfohdwuk3ogi.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/01/17/258999284/5943ef23f4dde5b6015a06e67e8332a5_7948056671343155927.png')
                .elemental().damage(2).cost(3).handle(() => ({ status: 113111 })),
            skill('真红炽火之大铠').description('{dealDmg}，生成【sts113111】和【sts113112】。')
                .src('https://patchwiki.biligame.com/images/ys/2/21/a47iyqyy205fi0kyn38tmakcinh281j.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/01/17/258999284/7d6cb477d20cd8b75925ce62d3b73e8e_5295401799072493605.png')
                .burst(2).damage(2).cost(3).handle(event => ({ status: [113111, [113112, !!event.talent]] }))
        ),

    1312: () => hero(365).name('辛焱').since('v4.7.0').offline('v5').liyue().pyro().claymore()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/03/258999284/2538459953fb12e38da66416bd1db19a_2302423233068754101.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/78f87dda37f211ee6e090ee66503335d.png')
        .normalSkill('炎舞')
        .skills(
            skill('热情拂扫').description('{dealDmg}，随机[舍弃]1张[当前元素骰费用]最高的手牌，生成【sts113121】。')
                .description('{dealDmg}，[舍弃]1张手牌，生成【sts113121】。', 'v5')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/dbd50c015ba92d80ee8c5feab9b1f16d.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/03/258999284/32dd71b5685b54f23af58c4afa8cffc7_1218700248488941422.png')
                .elemental().damage(2).cost(3).handle((event, ver) => {
                    event.cmds.discard({ mode: ver.isOffline ? CMD_MODE.Random : CMD_MODE.HighHandCard, isRandom: true });
                    return { status: 113121, notPreview: ver.gte('v6.1.0') }
                }),
            skill('叛逆刮弦').description('{dealDmg}，对所有敌方后台角色造成2点[穿透伤害]\\；[舍弃]我方所有手牌，生成【sts113123】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/0f007a2905436bfbbcc0f286889fea82.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/03/258999284/6387793092d6e4fbf598834d1c4735b0_3596019311060413612.png')
                .burst(2).damage(3).dmgElement(DAMAGE_TYPE.Physical).cost(3).handle((event, ver) => {
                    event.cmds.discard({ mode: CMD_MODE.AllHandCards });
                    return { pdmg: 2, status: 113123, notPreview: ver.gte('v6.1.0') }
                })
        ),

    1313: () => hero(395).name('夏沃蕾').since('v4.8.0').fontaine(HERO_TAG.ArkheOusia).pyro().polearm()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/6c91fd059cdcc4f1c068b0a255350433_8349286385786874049.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/a428c5149c159454c1ea98b254d80990.png')
        .normalSkill('线列枪刺·改')
        .skills(
            skill('近迫式急促拦射').description('{dealDmg}。；【此技能结算后：】如果我方手牌中含有【crd113131】，则[舍弃]1张并治疗我方受伤最多的角色1点。')
                .src('https://patchwiki.biligame.com/images/ys/7/71/lh98vjaiu8gy537a5k4a3ypm6rde11w.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/550f45fcecc3b2ed7c472f0b5854350e_764894768056545994.png')
                .elemental().damage(2).cost(3).handle(event => {
                    const { hcards, cmds } = event;
                    if (hcards.every(c => c.id != 113131)) return;
                    cmds.heal(1, { target: CMD_MODE.MaxHurt }).discard({ card: 113131 });
                }),
            skill('圆阵掷弹爆轰术').description('{dealDmg}，在敌方场上生成【sts113132】。')
                .src('https://patchwiki.biligame.com/images/ys/2/2c/b0tlvwd776zbom2sewxulwqzyq2fsa6.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/065f5a0ba4fa470e36c730b94862e27e_5007009973065767790.png')
                .burst(2).damage(2).cost(3).handle(() => ({ statusOppoPre: 113132 })),
            skill('纵阵武力统筹').description('【敌方角色受到超载反应伤害后：】生成手牌【crd113131】。（每回合1次）')
                .src('https://patchwiki.biligame.com/images/ys/f/fe/etjv39dbype1nvxty7pn43rlczzrf3p.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/a5b60cf0ca11cd6359a6c54c815174e1_907488869279933822.png')
                .passive().handle(event => {
                    const { skill: { useCntPerRound }, cmds } = event;
                    if (useCntPerRound > 0) return;
                    cmds.getCard(1, { card: 113131 });
                    return { triggers: 'Overload-oppo' }
                })
        ),

    1314: () => hero(454).name('阿蕾奇诺').since('v5.4.0').fatui().pyro().polearm()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/02/11/258999284/6d1379337d377cb94b3a5df789c57af0_4432986078863302985.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u8c1lh/2b18a446223227da615ba874800e6a7e.png')
        .normalSkill(skill => skill('斩首之邀').description('，若可能，消耗目标至多3层【sts122】，提高等量伤害。')
            .handle(event => {
                const sts122 = event.eDmgedHero.heroStatus.get(122);
                if (!sts122) return;
                const addDmgCdt = Math.min(3, sts122.useCnt);
                return { addDmgCdt, exec: () => sts122.minusUseCnt(addDmgCdt) }
            }))
        .skills(
            skill('万相化灰').description('在对方场上生成3层【sts113141】，然后{dealDmg}。')
                .description('在对方场上生成5层【sts113141】，然后{dealDmg}。', 'v6.2.0')
                .src('https://patchwiki.biligame.com/images/ys/d/d5/ggy5txvitobnp70gsp8u761qxv84y43.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/02/11/258999284/7810c834269545540dea50ba88c3a25c_6894619581902279780.png')
                .elemental().damage(2).cost(3).handle(() => ({ statusOppoPre: 113141 })),
            skill('厄月将升').description('{dealDmg}，移除自身所有【sts122】，每移除1层，治疗自身1点。')
                .src('https://patchwiki.biligame.com/images/ys/d/da/cucu0jsa375iqeeh9xzfeohcueq6gcc.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/02/11/258999284/deb7835cea5aa6a48d80b8880ead635b_7631695322014410848.png')
                .burst(3).damage(4).cost(3).handle(event => {
                    const { hero: { heroStatus } } = event;
                    const sts122 = heroStatus.get(122);
                    if (!sts122) return;
                    return { heal: sts122.useCnt, exec: () => sts122.dispose() }
                }),
            skill('唯厄月可知晓').description('角色不会受到【ski,2】以外的治疗。；【自身附属〖sts122〗时：】角色造成的[物理伤害]变为[火元素伤害]。')
                .src('https://patchwiki.biligame.com/images/ys/5/54/pxn17pilom6vwve4bs6vsemh1dvt89k.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/02/11/258999284/a2a8eb8cafea01ec4461915fe495127c_5101380063673897230.png')
                .passive().handle(event => {
                    const { hero, heal, source, trigger } = event;
                    if (trigger == 'skill' && hero.heroStatus.has(122)) return { triggers: trigger, dmgElement: DAMAGE_TYPE.Pyro, isNotAddTask: true }
                    if (trigger == 'pre-heal' && source != 13143) heal[hero.hidx] = -1;
                }),
            skill().passive(true).handle(event => {
                const { restDmg, hero, talent } = event;
                const sts122 = hero.heroStatus.get(122);
                if (restDmg <= 0 || !sts122 || !talent) return;
                return { triggers: 'reduce-dmg', restDmg: restDmg - 1, exec: () => sts122.minusUseCnt() }
            })
        ),

    1315: () => hero(478).name('玛薇卡').since('v5.7.0').spMaxEnergy(6).natlan().pyro().claymore()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/18/258999284/d1efa2f0e867de548415cdb7bfce1499_1736497909645663241.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6851f3bc/bd52f08c820bc007bf2358413fba8bce.png')
        .normalSkill('以火织命')
        .skills(
            skill('称名之刻').description('自身进入【sts113151】，获得2点「夜魂值」，并从3张【驰轮车】中[挑选]1张加入手牌。')
                .src('https://patchwiki.biligame.com/images/ys/4/49/c9v7tv37dp19lo61rq4sk363ucfmtz7.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/06/18/258999284/3b17437c8cb0d89864c9d3577ef3891a_5376680950361440983.png')
                .explain(...Array.from({ length: 3 }, (_, i) => `botcrd${113154 + i}`))
                .elemental().cost(3).cost(2, 'v5.8.0').handle(({ cmds }) =>
                    (cmds.getStatus(113151).getNightSoul(2).pickCard(3, CMD_MODE.GetCard, { card: [113154, 113155, 113156] }).res)),
            skill('燔天之时').description('本角色进入【sts113151】，获得1点「夜魂值」，消耗自身全部*[战意]，对敌方出战角色造成等同于消耗*[战意]数量[火元素伤害]。；若消耗了6点*[战意]，则自身附属【sts113152】。')
                .src('https://patchwiki.biligame.com/images/ys/7/7c/7fxaa5c7j8pian4bhrsqejz095b46pp.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/06/18/258999284/000ee3af3827bb90f6449f66e46dceeb_7084427594096869810.png')
                .burstSp(3).cost(4).handle(event => {
                    const { hero: { spEnergy }, cmds } = event;
                    cmds.getStatus(113151).getNightSoul().getEnergy(-spEnergy, { isSp: true });
                    return { status: isCdt(spEnergy >= 6, 113152), addDmgCdt: spEnergy }
                }),
            skill('战意').description('角色不会获得[充能]。；在我方消耗「夜魂值」或使用「普通攻击」后，获得1点*[战意]。；本角色使用「元素战技」或「元素爆发」时，附属【sts113153】。')
                .src('https://patchwiki.biligame.com/images/ys/8/8d/7lkubxbzsfo5qrfe0gkf4e8nkrmp1jm.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/06/18/258999284/73b4f45ecb5c27f78ccea53dd0459430_3782408909774728081.png')
                .passive().handle(event => {
                    const { trigger, cmds, hero: { hidx, isFullEnergy } } = event;
                    if (['skilltype2', 'skilltype3'].includes(trigger)) {
                        cmds.getStatus(113153);
                        return { triggers: trigger }
                    }
                    if (['consumeNightSoul', 'after-skilltype1', 'after-other-skilltype1'].includes(trigger) && !isFullEnergy) {
                        cmds.getEnergy(1, { hidxs: hidx, isSp: true });
                        return { triggers: trigger }
                    }
                })
        ).uiMaxEnergy(3).updateEnergyIcon((hero, energyCnt) => {
            const { UI: { maxEnergy }, spEnergy } = hero;
            return [
                new Array(maxEnergy).fill(0).map((_, eidx) => {
                    if (spEnergy + Math.max(0, energyCnt) - maxEnergy - 1 >= eidx) return '/image/sp-energy-1315/charged.png';
                    return '/image/sp-energy-1315/empty.png';
                }), new Array(maxEnergy).fill(0).map((_, eidx) => {
                    const isCharged = spEnergy + Math.max(0, energyCnt) - 1 >= eidx;
                    const isFull = spEnergy + Math.max(0, energyCnt) - maxEnergy - 1 >= eidx;
                    return `/image/sp-energy-1315/${isCharged ? 'charged' : 'empty'}${isFull ? '-full' : ''}.png`;
                }), new Array(maxEnergy).fill(0).map((_, eidx) => {
                    if (energyCnt < 0) return 2;
                    return +((spEnergy - 1 < eidx && spEnergy + energyCnt - 1 >= eidx) ||
                        spEnergy - maxEnergy - 1 < eidx && spEnergy + energyCnt - maxEnergy - 1 >= eidx);
                })
            ]
        }),

    1316: () => hero(534).name('嘉明').since('v6.2.0').liyue().pyro().claymore()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/86ff736731cb073bdc5d629f0066a181_1376970098695597848.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/67c7f716/8d7528bb86f445a1b5c2224512d5cb42.png')
        .normalSkill('刃爪悬星')
        .skills(
            skill('瑞兽登高楼').description('{dealDmg}，自身附属【sts113161】，我方切换到下一个角色。')
                .src('https://patchwiki.biligame.com/images/ys/4/4f/ie34sm1j4j5ini8zral4i0iche8kl24.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/161962d980fe4c8fa3b5347a8ba9a978_56842598150926854.png')
                .elemental().damage(1).cost(3).handle(({ cmds }) => (cmds.switchAfter(), { statusPre: 113161 })),
            skill('璨焰金猊舞').description('{dealDmg}，自身附属【sts113162】。')
                .src('https://patchwiki.biligame.com/images/ys/b/b6/5b3mcpwua7s0c4z73d3114fire4cpry.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/24fc35907cdf894b68b8b19f9ce18020_6441721330980571018.png')
                .burst(3).damage(2).cost(3).handle(() => ({ status: 113162 }))
        ),

    1317: () => hero(608).name('杜林').since('v7.0.0').mondstadt().pyro().sword()
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a7ba97d/57e30bb834d47675a2fdced1bb668c56.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a7ba981/ea02d8378172f946c3f7e33ee6ad2775.png')
        .normalSkill('芒焰之翼斩')
        .skills(
            skill('二元式·聚分熔炼').description('{dealDmg}，自身附属【sts113175】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/692f7dca/da5dc3d51a7f6b4c22cd1610d7db9498.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/08/11/258999284/96ff0960e6d0b1b4a96d244c7338217a_7342066132693646928.png')
                .elemental().damage(3).cost(3).handle(({ cmds }) => cmds.getStatus(113175).res),
            allSkills[13173](),
            skill('光灵遵神数显现').id(13175).description('【自身使用「普通攻击」后：】将自身「元素爆发」切换为【rsk13174】。；【自身使用「元素战技」后：】将自身「元素爆发」切换为【rsk13173】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a7ba982/4e058ed810ec6cf0ab189eded19d63fe.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/08/11/258999284/de8ef2f07b208ada001ec36d0b0919c3_7411580236368861670.png')
                .passive().handle(event => {
                    const { cmds, trigger, hidx } = event;
                    if (trigger == 'after-skilltype1') cmds.changeSkill(hidx, 13174, 2);
                    else if (trigger == 'after-skilltype2') cmds.changeSkill(hidx, 13173, 2);
                    return { triggers: ['after-skilltype1', 'after-skilltype2'] }
                })
        ),

    1318: () => hero(644).name('尼可').since('v7.4.0').pyro().catalyst()
        .src('#')
        .avatar('#AvatarIcon_Nicole')
        .normalSkill('托喻')
        .skills(
            skill('圣言默示·未现之光').description('生成2层[护盾]，为我方所有角色附属【sts113181】。')
                .src('#',
                    '')
                .elemental().cost(3).handle(event => {
                    const { cmds, heros } = event;
                    cmds.getStatus([[203, 2]]).getStatus(113181, { hidxs: heros.allHidxs() });
                }),
            skill('圣言默示·天路历程').description('生成2层【sts113183】。')
                .src('#',
                    '')
                .burst(2).cost(3).handle(() => ({ status: [[113183, 2]] }))
        ),

    1401: () => hero(26).name('菲谢尔').offline('v4').mondstadt().electro().bow()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/08/02/195563531/41fc0a943f93c80bdcf24dbce13a0956_3894833720039304594.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/e4166ac0aa3f216c59ff3e8a5e44fa70.png')
        .normalSkill('灭罪之矢')
        .skills(
            skill('夜巡影翼').description('{dealDmg}，召唤【smn114011】。')
                .src('https://patchwiki.biligame.com/images/ys/2/29/9ikuan4r5rhgza5nlxl86m718d3zmtt.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/4ab444ac20da8ea0990ff891600596ed_358383106993654545.png')
                .elemental().damage(1).cost(3).handle(event => ({ summon: [[114011, !!event.talent]] })),
            skill('至夜幻现').description('{dealDmg}，对所有敌方后台角色造成2点[穿透伤害]。')
                .src('https://patchwiki.biligame.com/images/ys/5/5e/oi2xpx4ad1wuo0g4nozm1yqfxzmzrut.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/bac9b0ca7056b02ffac854871d7cb0e0_7559183843121315562.png')
                .burst(3).damage(4).cost(3).handle(() => ({ pdmg: 2 }))
        ),

    1402: () => hero(27).name('雷泽').offline('v3').mondstadt().electro().claymore()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/52cc6519a87290840830b64f25117070_8992911737218383504.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/04a1d8fdbc395113542897c6ea6f13c5.png')
        .normalSkill('钢脊')
        .skills(
            skill('利爪与苍雷').description('{dealDmg}。')
                .src('https://patchwiki.biligame.com/images/ys/0/02/e16tz7kk056z1n3duql87hoj6gxf8z5.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/d9a4f69257c64d52769a6b0a9af8031a_2133845428381568499.png')
                .elemental().damage(3).cost(3),
            skill('雷牙').description('{dealDmg}，本角色附属【sts114021】。')
                .src('https://patchwiki.biligame.com/images/ys/0/04/o12dwfbbsokckmhk1rmuj9i5fekwenv.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/2fcead6f24aba2d2595e98615756f175_4684225450339126121.png')
                .burst(2).burst(3, 'v3.8.0').damage(3).damage(5, 'v3.8.0').cost(3).handle(() => ({ status: 114021 }))
        ),

    1403: () => hero(28).name('刻晴').offline('v1').liyue().electro().sword()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/2dd94ec81fda4b55e9d90ae89de4cf80_5019006447640086752.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/c6196a177b92302347a85c6e51fde46a.png')
        .normalSkill('云来剑法')
        .skills(
            skill('星斗归位').description('{dealDmg}，生成手牌【crd114031】。')
                .src('https://patchwiki.biligame.com/images/ys/5/58/8ajyn7zzhal0dopp6vi3lnryq12gq28.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/c351b44d3163278214f6f9db09c020fd_3304441541356399096.png')
                .elemental().damage(3).cost(3).handle(event => {
                    const { talent, hcard, hcards, cmds } = event;
                    const hasCard114031 = hasObjById(hcards, 114031) || hcard?.id == 114031;
                    if (!hasCard114031) cmds.getCard(1, { card: 114031 });
                    else if (hcard?.id != 114031) cmds.discard({ card: 114031 });
                    return { status: isCdt(hasCard114031, [[114032, !!talent]]) }
                }),
            skill('天街巡游').description('{dealDmg}，对所有敌方后台角色造成3点[穿透伤害]。')
                .src('https://patchwiki.biligame.com/images/ys/a/a0/hl9rfd4cwbif4a7gw3zmep0cdsgn6mu.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/a74c053cad9ec216f37e5dc8ab5094d0_6153800052390998584.png')
                .burst(3).damage(4).cost(4).handle(() => ({ pdmg: 3 }))
        ),

    1404: () => hero(29).name('赛诺').offline('v4').sumeru().electro().polearm()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/7f62549984cde8b10d694d05c0618a06_5004521367910517162.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/bf685f0e1d6e30d903fb7c9202a4acdc.png')
        .normalSkill('七圣枪术')
        .skills(
            skill('秘仪·律渊渡魂').description('{dealDmg}，【sts114041】的「凭依」级数+1。').description('{dealDmg}。', 'v4.8.0')
                .src('https://patchwiki.biligame.com/images/ys/4/4e/07nlgs0ws704oq4zbisr6ocw66qiyxh.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/4158f2729a2812dd54941af53f348acc_440344287585392498.png')
                .elemental().damage(3).cost(3),
            skill('圣仪·煟煌随狼行').description('{dealDmg}，【sts114041】的「凭依」级数+2。')
                .src('https://patchwiki.biligame.com/images/ys/4/43/97c3rcihd4xaaxhdqfmjiy5acjtr6xs.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/a4c6f2756a7b065b0319bddd5f9d61ee_4163672646150158077.png')
                .burst(2).damage(4).cost(4),
            skill('行度誓惩').description('战斗开始时，初始附属【sts114041】。')
                .src('https://patchwiki.biligame.com/images/ys/7/71/7jaouwue7o0q82ndc0f2da0sw5nxc4d.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/c61b597d14d7915b53d8bf462e8ad609_6351825637878214573.png')
                .passive().handle(() => ({ triggers: ['game-start', 'revive'], status: 114041 }))
        ),

    1405: () => hero(30).name('北斗').since('v3.4.0').offline('v2').maxHp(11).maxHp(10, 'v5.7.0', 'v2').liyue().electro().claymore()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/01/16/12109492/20a9053476de0a5b82ae38f678df287b_1479624244948739352.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/f68c082b2adf084ad7783776ceb1c334.png')
        .normalSkill('征涛')
        .skills(
            skill('捉浪').description('本角色附属【sts114051】，并[准备技能]：【rsk14054】。')
                .src('https://patchwiki.biligame.com/images/ys/e/e5/k9meeap7ei7ox3q9yx4b6803v79m6om.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/12/09/12109492/ab87d12b9075094e4ddc0637d3d938ba_5680751413245970029.png')
                .elemental().cost(3).handle(() => ({ status: [114051, 114055] })),
            skill('斫雷').description('{dealDmg}，生成【sts114053】。')
                .src('https://patchwiki.biligame.com/images/ys/e/e8/738iv8ypner8eho40gwxipqfr6hzfdg.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/12/09/12109492/de30554b41553d6c58e6922c47937862_5183453852325935866.png')
                .burst(3).damage(2).damage(3, 'v3.8.0').cost(3).cost(4, 'v3.8.0').handle(() => ({ status: 114053 }))
        ),

    1406: () => hero(31).name('九条裟罗').since('v3.5.0').offline('v1').inazuma().electro().bow()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/02/27/12109492/7bef3d1a8bfd273866a62b05ce89c0c2_2441417120175670805.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/668657253155dc79461268e4be2b93b6.png')
        .normalSkill('天狗传弓术')
        .skills(
            skill('鸦羽天狗霆雷召咒').description('{dealDmg}，召唤【smn114061】。')
                .src('https://patchwiki.biligame.com/images/ys/7/7a/0we2peecoitxx412iw1toi30feb7uqz.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2023/02/04/12109492/cf253866ef5fd4ae4d19e81afbefd074_689676764945311191.png')
                .elemental().damage(1).cost(3).handle(() => ({ summon: 114061 })),
            skill('煌煌千道镇式').description('{dealDmg}，召唤【smn114062】。')
                .src('https://patchwiki.biligame.com/images/ys/8/88/a454xedesmgk8h4a9q4f4wddudzzkwq.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2023/02/04/12109492/affa346d8b3bdc6281da340c52f5c4a4_394143682255893684.png')
                .burst(2).damage(2).damage(1, 'v6.6.0').cost(4).handle(() => ({ summon: 114062 }))
        ),

    1407: () => hero(32).name('雷电将军').since('v3.7.0').offline('v3').inazuma().electro().polearm()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/e9cb40e812da2147e3786f7cc3b2bd7d_208524583698335951.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/4069a33a82e3fc1327f97e14de6d16eb.png')
        .normalSkill('源流')
        .skills(
            skill('神变·恶曜开眼').description('召唤【smn114071】。')
                .src('https://patchwiki.biligame.com/images/ys/2/2e/7b213rdcyu4wbzbt2lyz3xge9jur2u6.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/ca5a55d164f3a97852b0d7fc59d09875_1236252164045819134.png')
                .elemental().cost(3).handle(() => ({ summon: 114071 })),
            skill('奥义·梦想真说').description('{dealDmg}，其他我方角色获得2点[充能]。')
                .src('https://patchwiki.biligame.com/images/ys/8/84/3elwfz4r3jrizlpe5zx9f0vhqzc7aef.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/e32265b2715186774b8d4bcf3d918880_1471851977626289486.png')
                .burst(2).damage(3).cost(3).cost(4, 'v5.7.0').handle(event => {
                    const { heros, talent, hero: { heroStatus }, cmds } = event;
                    cmds.getEnergy(2, { hidxs: heros.getBackHidxs() });
                    return { addDmgCdt: heroStatus.getUseCnt(114072) * (talent ? 2 : 1) }
                }),
            skill('诸愿百眼之轮').description('战斗开始时，初始附属【sts114072】。')
                .src('https://patchwiki.biligame.com/images/ys/0/0f/5ardhper4s2i541lmywmazv31hfn0q9.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/2df2771f98519d3d46ad0551977ca99a_7788585308123167206.png')
                .passive().handle(() => ({ triggers: ['game-start', 'revive'], status: 114072 }))
        ),

    1408: () => hero(33).name('八重神子').since('v3.7.0').offline('v3').inazuma().electro().catalyst()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/7e55525ee5cff216360b46322aa107ee_5470950562732053429.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/82839e50c43ef6d72676e9b6957fadba.png')
        .normalSkill('狐灵食罪式')
        .skills(
            skill('野千役咒·杀生樱').description('召唤【smn114081】。如果场上原本已存在【smn114081】，则额外使其造成的伤害+1。（最多+1）')
                .description('召唤【smn114081】。', 'v5.3.0')
                .src('https://patchwiki.biligame.com/images/ys/3/3d/guf5f3kk06kmo3y0uln71jqsovem8yk.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/5d52bb5027ee98ea6295c7cbe6f75260_4362138600485261556.png')
                .elemental().cost(3).handle((event, ver) =>
                    ({ summon: [[114081, isCdt((ver.gte('v5.3.0') || ver.isOffline) && event.summons.has(114081), 2)]] })),
            skill('大密法·天狐显真').description('{dealDmg}\\；如果我方场上存在【smn114081】，则将其消灭，然后生成【sts114083】。')
                .src('https://patchwiki.biligame.com/images/ys/e/ea/8y36keriq61eszpx5mm5ph7fvwa07ad.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/b5ebdd77cfd7a6e12d1326c08e8f9214_6239158387266355120.png')
                .burst(2).damage(4).cost(3).handle(event => {
                    const { talent, summons, cmds } = event;
                    const smn114081 = summons.get(114081);
                    if (!smn114081) return;
                    cmds.getStatus(114083);
                    if (talent) cmds.getStatus(114082);
                    return { exec: () => smn114081.dispose() }
                })
        ),

    1409: () => hero(34).name('丽莎').since('v4.0.0').offline('v1').mondstadt().electro().catalyst()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/08/12/203927054/129fe37de1bed078b49b9bc79ef2e757_1437470149833493317.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/94c38cd6acf1adb7d0fa8cd4e72636e3.png')
        .normalSkill(skill => skill('指尖雷暴').description('；使敌方出战角色附属【sts114091】。')
            .description('；如果此技能为[重击]，则使敌方出战角色附属【sts114091】。', 'v5.1.0', 'v1')
            .handle((event, ver) => ({ statusOppo: isCdt(ver.gte('v5.1.0') || event.isChargedAtk, 114091) })))
        .skills(
            skill('苍雷').description('{dealDmg}\\；如果敌方出战角色未附属【sts114091】，则使其附属【sts114091】。')
                .src('https://patchwiki.biligame.com/images/ys/1/13/1tkxwb0js8qxi9yi8bm6tpub8f9ba19.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/08/03/203927054/bb9487283d20c857804988ace8572ebc_971397791433710881.png')
                .elemental().damage(2).cost(3).handle(event => {
                    if (event.eheros.getFront().heroStatus.has(114091)) return;
                    return { statusOppo: 114091 }
                }),
            skill('蔷薇的雷光').description('{dealDmg}，召唤【smn114092】，使敌方出战角色附属【sts114091】。')
                .description('{dealDmg}，召唤【smn114092】。', 'v4.8.0')
                .src('https://patchwiki.biligame.com/images/ys/0/01/l5uobg3f84vj4x52kanzphba9ype2tw.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/08/03/203927054/d641396daad417dda3c4f9a26f02bfdc_897742072769166162.png')
                .burst(2).damage(2).cost(3).handle((_, ver) => ({ summon: 114092, statusOppo: isCdt(ver.gte('v4.8.0'), 114091) }))
        ),

    1410: () => hero(35).name('多莉').since('v4.2.0').offline('v5').sumeru().electro().claymore()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/11/04/258999284/20b47c429b784fac1ef2c80d560c93cc_6932125694251188191.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/871b0b3d06bc11d69f9cb1df72309371.png')
        .normalSkill('妙显剑舞·改')
        .skills(
            skill('镇灵之灯·烦恼解决炮').description('{dealDmg}，召唤【smn114101】。')
                .src('https://patchwiki.biligame.com/images/ys/3/37/1eiismiuis2sxbg937vk1uhz3ge2yr2.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/11/04/258999284/91280ec7f6956790332305adff93a619_8857314989004908195.png')
                .elemental().damage(2).cost(3).handle(() => ({ summon: 114101 })),
            skill('卡萨扎莱宫的无微不至').description('{dealDmg}，召唤【smn114102】。')
                .src('https://patchwiki.biligame.com/images/ys/b/b7/pzuxl8ukf3do834omkdzx5p8yfape0u.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/11/04/258999284/a1870db7855c7037f700f74152d1f28e_1635879084262346523.png')
                .burst(2).damage(1).cost(3).handle(event => ({ summon: [[114102, !!event.talent]] }))
        ),

    1411: () => hero(348).name('久岐忍').since('v4.6.0').offline('v5').inazuma().electro().sword()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/97e8a503ac00ee72817a33b15bc6e971_1406073271702365176.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/4a44a309f2d797406a2389655b03234d.png')
        .normalSkill('忍流飞刃斩')
        .skills(
            skill('越袚雷草之轮').description('生成【sts114111】。如果本角色生命值至少为6，则对自身造成2点[穿透伤害]。')
                .src('https://patchwiki.biligame.com/images/ys/3/31/fv5yfpb6wv4qr22o5shuixr9zqnpxcm.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/2c5603069fd6b7e1738de78d8ee13a40_2690219876080442261.png')
                .elemental().cost(3).handle(event => ({ status: 114111, pdmgSelf: isCdt(event.hero.hp >= 6, 2) })),
            skill('御咏鸣神刈山祭').description('{dealDmg}，治疗本角色2点。')
                .src('https://patchwiki.biligame.com/images/ys/e/e9/s3ky8ara3d50e1z7ced1wyap6iwmhoi.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/20e4d43aa23679f40e2f3afbdb467a3b_3325226986841086396.png')
                .burst(2).damage(4).cost(3).handle(() => ({ heal: 2 }))
        ),

    1412: () => hero(445).name('克洛琳德').since('v5.3.0').fontaine(HERO_TAG.ArkheOusia).electro().sword()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/12/31/258999284/adef4ee6c8ae0b4db618caf0e86531ff_6176090203850156704.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u502gh/c61c0c32057a97d78f2a1c88d228642e.png')
        .normalSkill(skill => skill('逐影之誓').damage(1)
            .description('如果本角色附属【sts114121】，则此技能少花费1个[无色元素骰]。')
            .handle(event => ({ minusDiceSkill: { skilltype1: isCdt(event.hero.heroStatus.has(114121), [0, 1, 0]) } })))
        .skills(
            skill('狩夜之巡').description('自身附属【sts114121】，移除自身所有【sts122】。然后根据所移除的层数，造成[雷元素伤害]，并治疗自身。（伤害和治疗最多4点）')
                .src('https://patchwiki.biligame.com/images/ys/b/b7/agbainwvpxydyft7odt4jvvjlawtjhc.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/12/31/258999284/46fcc98c1a7293e393ee520246fb2693_4818683097172627285.png')
                .elemental().cost(2).handle(event => {
                    const sts122 = event.hero.heroStatus.get(122);
                    const cnt = Math.min(4, sts122?.useCnt ?? 0);
                    return { addDmgCdt: cnt, heal: cnt, status: 114121, exec: () => sts122?.dispose() }
                }),
            skill('残光将终').description('{dealDmg}，自身附属4层【sts122】。')
                .src('https://patchwiki.biligame.com/images/ys/2/25/rky0mg25hu7cdg7imhukjzv1kof8zfo.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/01/01/258999284/69cf1e122a47e7f9be17f270561b3e97_8748368510268606258.png')
                .burst(2).damage(3).cost(3).handle(() => ({ status: [[122, 4]] }))
        ),

    1413: () => hero(469).name('赛索斯').since('v5.6.0').sumeru().electro().bow()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/05/06/258999284/f34d34b3dd6e957234e879f1349f7e36_4599716883224681823.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/681a94af/c9ceaca5edf81dec5210f7cad044e713.png')
        .normalSkill(skill => skill('王家苇箭术').energy(-1))
        .skills(
            skill('古仪·鸣砂掣雷').description('敌方出战角色[附着雷元素]，我方切换到下一个角色。自身附属【sts114132】。')
                .src('https://patchwiki.biligame.com/images/ys/7/70/s44gx2xp45eshijmd0gvbdb0j102o4m.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/05/06/258999284/4bf73369fa5d88135d922835143cd6af_1465120113594108114.png')
                .elemental().cost(2).handle(({ cmds }) => (cmds.after.switchAfter(), { isAttachOppo: true, statusPre: 114132 })),
            skill('秘仪·瞑光贯影').description('{dealDmg}，自身附属【sts114131】。')
                .src('https://patchwiki.biligame.com/images/ys/d/d8/e75533dd0qa4yzg7kafocuxki4mrowt.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/05/06/258999284/beeb23fb35fe9eb3733358e0bab70841_6737855537393504262.png')
                .burst(4).damage(3).cost(3).handle(() => ({ status: 114131 })),
            skill('黑鸢的密喻').description('自身「普通攻击」不会获得[充能]。；自身「普通攻击」后：如可能，消耗全部[充能]，对生命值最低的敌方造成等额+1的[穿透伤害]。')
                .src('https://patchwiki.biligame.com/images/ys/7/71/ojtwo4ib1f0i8462d3jk7pjw6f86oxx.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/05/06/258999284/37808a6df83732f6825ccd12210ca4a3_9041641115482655982.png')
                .passive().handle(event => {
                    const { hero: { energy }, cmds, eheros } = event;
                    if (energy == 0) return;
                    cmds.getEnergy(-energy).attack(energy + 1, DAMAGE_TYPE.Pierce, { hidxs: eheros.getMinHpHidxs() })
                    return { triggers: 'after-skilltype1', isTrigger: true }
                })
        ),

    1414: () => hero(506).name('伊安珊').since('v6.0.0').maxHp(11).maxHp(12, 'v6.2.0').natlan().electro().polearm()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/09/09/258999284/898024fe1b7da0a2ca85d9c5dfd115af_5856139406581779483.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/68c0b1b4/8a424be2a08d93afc62ff888b32f9434.png')
        .normalSkill('负重锥击')
        .skills(
            skill('电掣雷驰').description('{dealDmg}，自身进入【sts114141】，获得1点「夜魂值」，生成1层【sts170】。')
                .src('https://patchwiki.biligame.com/images/ys/2/29/5i2wyurywnnditvmsehswyu870y20bu.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/09/09/258999284/3be19f896d2d69abf23bea715e6b6bc9_6991635084269005010.png')
                .elemental().damage(2).cost(3).handle(({ cmds }) => (cmds.getStatus(114141).getNightSoul(), { status: 170 })),
            skill('力的三原理').description('{dealDmg}，自身进入【sts114141】，获得1点「夜魂值」，生成【sts114142】。')
                .src('https://patchwiki.biligame.com/images/ys/5/5d/3ijtov92wgmsy4lqk7nf6d38qqwq21s.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/09/09/258999284/d1c5a8d4608f2298ca4f55bc251cd9f6_758051669045626887.png')
                .burst(2).damage(2).damage(3, 'v6.2.0').cost(3).handle(event => {
                    const { cmds, talent } = event;
                    cmds.getStatus(114141).getNightSoul();
                    return { status: [[114142, !!talent]] }
                }),
            skill('热量均衡计划').description('自身处于【sts114141】时，我方角色[准备技能]或累计2次「切换角色」后，如果「夜魂值」为2，则治疗我方受伤最多的角色1点，否则，获得1点「夜魂值」。（每回合3次）')
                .src('https://patchwiki.biligame.com/images/ys/f/f6/cvlk7z91f8097gd4j74iwx5h8kk7gjl.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/09/09/258999284/371370a0816db0ff4c07a72e3dda8957_3785382152197264817.png')
                .passive().variables('switch').perCnt(3).handle(event => {
                    const { skill, hero, heros, trigger, cmds } = event;
                    const nightSoul = hero.heroStatus.get(114141);
                    if (!nightSoul || (skill.perCnt <= 0 && trigger != 'switch')) return;
                    if ((trigger == 'switch' && skill.perCnt > 0 && skill.variables.switch == 1) || trigger == 'ready-skill') {
                        if (nightSoul.useCnt != 2) cmds.getNightSoul(1, hero.hidx);
                        else {
                            const hidxs = heros.getMaxHurtHidxs();
                            if (hidxs.length == 0) return;
                            cmds.heal(1, { hidxs });
                        }
                    }
                    return {
                        triggers: ['ready-skill', 'switch'],
                        exec: () => {
                            if (trigger == 'ready-skill' || (skill.variables.switch == 1 && skill.perCnt > 0)) skill.minusPerCnt();
                            if (trigger == 'switch') skill.variables.switch = (skill.variables.switch + 1) % 2;
                        }
                    }
                })
        ),

    1415: () => hero(521).name('瓦雷莎').since('v6.1.0').natlan().electro().catalyst()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/10/19/258999284/0fed0793b4e875fe8972179809f9dde7_8861262489076230447.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/68f81ec5/df65120046a94453078de83a756db16e.png')
        .normalSkill(skill => skill('角力搏摔').description('【此次技能为[下落攻击]时：】造成的伤害+1，自身进入【sts114151】，并获得1点「夜魂值」。')
            .handle(event => {
                if (!event.isFallAtk) return;
                event.cmds.getStatus(114151).getNightSoul(1);
                return { addDmgCdt: 1 }
            }))
        .skills(
            skill('夜虹逐跃').description('{dealDmg}，自身附属【sts114154】，进入【sts114151】，并获得1点「夜魂值」，然后我方切换到下一个角色。')
                .src('https://patchwiki.biligame.com/images/ys/6/64/5urbvso0qhm0b77t5vj3lr9m3t741fp.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/10/19/258999284/839e11eebc9df599f89df322364261d1_7154275250751623092.png')
                .elemental().damage(2).cost(3).handle(({ cmds }) => cmds.getStatus([114154, 114151]).getNightSoul(1).switchAfter().res),
            skill('闪烈降临！').description('{dealDmg}，自身附属【sts114152】。')
                .src('https://patchwiki.biligame.com/images/ys/c/cd/qaqebxrnja20b64924duql0z3523bn3.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/10/19/258999284/7028abae2ff6172ce29f8a6a6660e833_2206190065272515264.png')
                .burst(3).damage(3).cost(3).handle(() => ({ status: 114152 })),
            skill('连势，三重腾跃！').description('【〖hro〗使用技能后：】如果自身「夜魂值」等于2，则消耗2点「夜魂值」，自身附属【sts114152】。')
                .src('https://patchwiki.biligame.com/images/ys/e/e5/2phe6jv2402t53p4pohqr6urtbacxk5.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/10/19/258999284/120e7d4a50cb1fe0f77f7d9a4c1c0dac_2932626368172569270.png')
                .passive().handle(event => {
                    const { hero: { heroStatus }, hidx, cmds } = event;
                    if (heroStatus.getUseCnt(STATUS_TYPE.NightSoul) != 2) return;
                    cmds.consumeNightSoul(hidx, 2).getStatus(114152, { hidxs: hidx });
                    return { triggers: 'after-skill', isTrigger: true }
                })
        ),

    1416: () => hero(545).name('欧洛伦').since('v6.3.0').natlan().electro().bow()
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6966dcbb/b5c814d87bb619b8f0da38e463b26c5b.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6966dce3/12c74aa8d1f230d4ccb06ba9347eaac7.png')
        .normalSkill('宿灵闪箭')
        .skills(
            skill('暝色缒索').description('{dealDmg}，生成【sts114162】。')
                .src('https://patchwiki.biligame.com/images/ys/8/87/qpdvvjam3tgvtin7ruqxmxqkmw0d8l1.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/01/12/258999284/ddaffb5f60f5a848ab869aeed66963d7_4194742434903521590.png')
                .elemental().damage(2).cost(3).handle(() => ({ status: 114162 })),
            skill('黯声回响').description('{dealDmg}，召唤【smn114161】。')
                .src('https://patchwiki.biligame.com/images/ys/4/48/c79dz8w66gkncqnzx5qilgsfj2srdjk.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/01/12/258999284/9b42c01c5434aa2eb62d15e344727cea_4055010393150111801.png')
                .burst(2).damage(2).cost(3).handle(() => ({ summon: 114161 })),
            skill('夜翳的通感').description('【我方触发感电或月感电反应后：】如果可能，消耗2点「夜魂值」，造成1点[雷元素伤害]。；我方造成此技能以外的[水元素伤害]或[雷元素伤害]后，自身进入【sts114163】，并获得1点「夜魂值」。（每回合1次）')
                .src('https://patchwiki.biligame.com/images/ys/9/90/d7vslyt0lkx687b5rv8t3q52div2uh7.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/01/12/258999284/33ccac2adea6cd18a9c2d59f14843ae6_3282756831587509125.png')
                .passive().perCnt(1).handle(event => {
                    const { source, cmds, skill, trigger, hero, eDmgedHero } = event;
                    const triggers: Trigger[] = ['ElectroCharged', 'other-ElectroCharged', 'LunarElectroCharged', 'other-LunarElectroCharged'];
                    if (triggers.includes(trigger)) {
                        if (hero.heroStatus.get(114163)?.useCnt != 2) return;
                        cmds.consumeNightSoul(hero.hidx, 2).attack(1, DAMAGE_TYPE.Electro, { isPriority: true });
                        return { triggers }
                    }
                    if (source == skill.id || skill.perCnt <= 0 || !eDmgedHero.isFront) return;
                    return {
                        triggers: ['Hydro-dmg', 'Electro-dmg', 'other-Hydro-dmg', 'other-Electro-dmg'],
                        exec: () => {
                            cmds.getStatus(114163, { hidxs: hero.hidx }).getNightSoul(1, hero.hidx);
                            skill.minusPerCnt();
                        }
                    }
                })
        ),

    1417: () => hero(556).name('伊涅芙').since('v6.4.0').nodkrai().electro().polearm()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/383e910b7c4f8afbecd33aae64f83f83_1492533290277562328.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/699e3484/92b2f1481ebbf678390fa1ad25ea5f6c.png')
        .normalSkill('除尘旋刃')
        .skills(
            skill('涤净模式·稳态载频').description('生成2点【sts203】，召唤【smn114171】。')
                .src('https://patchwiki.biligame.com/images/ys/a/a7/azg66uo8f7u8ivm2a2gmalchwzz44bk.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/d5e9e4c887176cfeb314b9bb6db22a55_5325643536553566871.png')
                .elemental().cost(3).handle(() => ({ status: [[203, 2]], summon: 114171 })),
            skill('至高律令·全域扫灭').description('{dealDmg}，召唤【smn114171】。')
                .src('https://patchwiki.biligame.com/images/ys/3/3d/l488aqs6hl2x5jg1ga62jtdrye3ly5l.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/039b55c9cc622899e554c30d65cc80b7_8830435731277881166.png')
                .burst(2).damage(4).cost(3).handle(() => ({ summon: 114171 })),
            skill('月兆祝赐·象拟中继').description('本局游戏中，敌方受到‹2›‹4›【感电反应】时，改为[月感电]反应。；自身在场，敌方行动牌被赋予【sts204】时：额外赋予【sts207】状态。')
                .src('https://patchwiki.biligame.com/images/ys/1/1b/erfgu50905guur9xa0j1yqv6iieeqzg.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/f147a4e227a2b03d776bf87717a9f9a0_1564233371995092023.png')
                .passive().handle(event => {
                    const { source, sourceHidx, cmds, playerInfo } = event;
                    if (source != 204) {
                        playerInfo.isLunarElectroCharged = true;
                        return { triggers: 'game-start', isNotAddTask: true }
                    }
                    cmds.getStatus(207, { isOppo: true, hidxs: Math.abs(sourceHidx), mode: isCdt(sourceHidx < 0, CMD_MODE.RandomPileCard) });
                    return { triggers: 'get-status-oppo' }
                }),
        ),

    1418: () => hero(584).name('菲林斯').since('v6.6.0').nodkrai().electro().polearm()
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a0cf9b1/26a55751bdb0d26106124917557bf5e3.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a0cf9ce/93f60d134f7edf938885f3f819debe2a.png')
        .normalSkill('扈圣魔枪')
        .skills(
            skill('古律·孤灯遗秘').description('每回合首次使用此技能时，造成{dmg+1}点[elDmg]，自身附属【sts114181】。再次使用此技能，消耗2点[充能]，自身[准备技能]：【rsk14185】。')
                .src('https://patchwiki.biligame.com/images/ys/b/b6/73ed09vxcs494wldbxx2o7bh5oex0yh.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/05/16/258999284/861feeddaee80052ddbf04f1a74302e2_1141190598548066098.png')
                .elemental().cost(2).handle(event => {
                    const { skill: { useCntPerRound }, hero: { energy } } = event;
                    if (useCntPerRound == 0) return { addDmgCdt: 1, status: 114181 }
                    return { status: 114182, isForbidden: energy < 1, energy: -2 }
                }),
            skill('旧仪·夜客致访').description('{dealDmg}，对所有敌方后台角色造成2点[穿透伤害]。')
                .src('https://patchwiki.biligame.com/images/ys/6/68/mrynk6yz4a3wse7gft1tdmzwxoq02yf.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/05/16/258999284/6ab1f1009f2c60fc0eb347fb255ca14a_367740960771308734.png')
                .burst(4).damage(6).cost(4).handle(() => ({ pdmg: 2 })),
            skill('月兆祝赐·旧世潜藏').description('本局游戏中，敌方受到‹2›‹4›【感电反应】时，改为[月感电]反应。；【自身在场，敌方行动牌被赋予〖sts204〗时：】对敌方场上生命值最高的角色造成1点[穿透伤害]。')
                .src('https://patchwiki.biligame.com/images/ys/1/1d/erfgu50905guur9xa0j1yqv6iieeqzg.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/05/16/258999284/a3de955a421411c43486a391fd543fd5_9141248537553146255.png')
                .passive().handle(event => {
                    const { source, playerInfo, cmds } = event;
                    if (source != 204) {
                        playerInfo.isLunarElectroCharged = true;
                        return { triggers: 'game-start', isNotAddTask: true }
                    }
                    cmds.attack(1, DAMAGE_TYPE.Pierce, { target: CMD_MODE.MaxHp });
                    return { triggers: 'get-status-oppo' }
                })
        ),

    1501: () => hero(36).name('砂糖').offline('v1').mondstadt().anemo().catalyst()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/a6944247959cfa7caa4d874887b40aaa_8329961295999544635.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/f21012595a86a127fcdb5cc4aec87e05.png')
        .normalSkill('简式风灵作成')
        .skills(
            skill('风灵作成·陆叁零捌').description('{dealDmg}，使对方强制切换到前一个角色。')
                .src('https://patchwiki.biligame.com/images/ys/6/6a/lu1s5jeliurancx62txk0i7pbgeu07d.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/20e905e459a535c372b1c0eacf6dd9d8_1859277343951133632.png')
                .elemental().damage(3).cost(3).handle(({ cmds }) => cmds.switchBefore(true).res),
            skill('禁·风灵作成·柒伍同构贰型').description('{dealDmg}，召唤【smn115011】。')
                .src('https://patchwiki.biligame.com/images/ys/8/8b/mfq7sbev9evjdy9lxkfsp96np5fockl.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/2f7e7dededadbb4bec6cd5a1e3b8714a_8254714025319039539.png')
                .burst(2).damage(1).cost(3).handle(event => ({ summonPre: [[115011, !!event.talent]] }))
        ),

    1502: () => hero(37).name('琴').offline('v1').maxHp(12).maxHp(10, 'v5.5.0', 'v1').mondstadt().anemo().sword()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/88b869ceca8108bfd6dd14a68d5e9610_2290626250490650584.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/9dd710fa45f1d7df996331ca92b2ae3a.png')
        .normalSkill('西风剑术')
        .skills(
            skill('风压剑').description('{dealDmg}，使对方强制切换到下一个角色。')
                .src('https://patchwiki.biligame.com/images/ys/7/76/qzlqexf6zwkkcpxpyevb3m4viwepssv.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/68d6fd8c9815617b0491dd19586ae2f4_2703229586151516906.png')
                .elemental().damage(3).cost(3).handle(({ cmds }) => { cmds.switchAfter(true) }),
            skill('蒲公英之风').description('治疗我方所有角色2点，召唤【smn115021】。')
                .src('https://patchwiki.biligame.com/images/ys/2/23/gqtjyn7ckzz3g0zbtmska8ws1ry1dqj.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/e4d3dd465a4f6026ba923619c1827c94_3960747061292563787.png')
                .burst(2).burst(3, 'v4.2.0').cost(4).handle(event => ({ summon: 115021, heal: 2, hidxs: event.heros.allHidxs() }))
        ),

    1503: () => hero(38).name('温迪').since('v3.7.0').offline('v2').maxHp(12).maxHp(10, 'v5.5.0', 'v2').mondstadt().anemo().bow()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/b8d0f177c157908bbe1ef65774d5a4e5_6672388573788855956.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/0ad1fda4450c4aa9949706c37324ee11.png')
        .normalSkill('神代射术')
        .skills(
            skill('高天之歌').description('{dealDmg}，生成【sts115031】。')
                .src('https://patchwiki.biligame.com/images/ys/f/fe/hhb16pe3sq5duv4cu299atxbi78k7ae.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/73d15303525e2658bf60d8336109d92e_404486790465744082.png')
                .elemental().damage(2).cost(3).handle(event => ({ status: [[115031, !!event.talent]] })),
            skill('风神之诗').description('{dealDmg}，召唤【smn115034】。')
                .src('https://patchwiki.biligame.com/images/ys/c/cf/iv3keguj9pqi3blf8j9xk10olca914v.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/3e4ec3f94bfd2547b1431d8fa2cd2889_8125698290989309719.png')
                .burst(2).damage(2).cost(3).handle(() => ({ summonPre: 115034 }))
        ),

    1504: () => hero(39).name('魈').since('v3.7.0').offline('v2').liyue().anemo().polearm()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/cdb6d5f322226b118ce989ed2f02e932_3401048792875977242.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/ac4a8ff803416b736c99096b6a7ff33a.png')
        .normalSkill('卷积微尘')
        .skills(
            skill('风轮两立').description('{dealDmg}。')
                .src('https://patchwiki.biligame.com/images/ys/8/82/16jnimrpz65wm0ch1npu1f35j3mbuyy.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/0f23faa9eda436e8d493764afaac9f5a_3023794288508183778.png')
                .elemental().damage(3).cost(3),
            skill('靖妖傩舞').description('{dealDmg}，本角色附属【sts115041】。')
                .src('https://patchwiki.biligame.com/images/ys/9/9f/7dxxr4z59ch7bsg0xaoxxi38meuaeff.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/081c165d08ff75ec2f15215cfc892056_2221900956718137863.png')
                .burst(2).damage(4).cost(3).handle(event => {
                    const status = [115041];
                    if (event.talent) status.push(115042);
                    return { status }
                })
        ),

    1505: () => hero(40).name('枫原万叶').since('v3.8.0').offline('v3').inazuma().anemo().sword()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/07/07/183046623/0aedb983698b4d5abcd1a4405a0ed634_7726035612370611710.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/83f16b6621747e630856b4e1a831f750.png')
        .normalSkill('我流剑术')
        .skills(
            skill('千早振').description('{dealDmg}，本角色附属【sts115051】。；如果此技能引发了扩散，则将【sts115051】转换为被扩散的元素。；【此技能结算后：】我方切换到后一个角色。')
                .src('https://patchwiki.biligame.com/images/ys/2/29/f7rwj3qb9kffejm2kt2oq7ltl843nrk.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/07/07/183046623/c492b46c71485b1377cf8c9f3f5dd6e8_6376046014259793309.png')
                .elemental().damage(1).damage(3, 'v4.8.0').cost(3).handle(({ swirlEl, cmds }) =>
                    (cmds.getStatus([[115051, swirlEl]]).after.switchAfter().res)),
            skill('万叶之一刀').description('{dealDmg}，召唤【smn115052】。')
                .src('https://patchwiki.biligame.com/images/ys/4/47/g6cfvzw12ruiclawmxh903fcoowmr9j.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/07/07/183046623/293efb8c9d869e84be6bc02039d72104_7417737523106108019.png')
                .burst(2).damage(1).damage(3, 'v4.8.0').cost(3).handle(() => ({ summonPre: 115052 }))
        ),

    1506: () => hero(41).name('流浪者').since('v4.1.0').offline('v4').anemo().catalyst()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/09/24/258999284/1c63a8f561bdfe0a7d7e1053ff9c42f8_8476567918375768271.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/942e8b6dc3fcd818cd8067cecb562225.png')
        .normalSkill('行幡鸣弦')
        .skills(
            skill('羽画·风姿华歌').description('{dealDmg}，本角色附属【sts115061】。')
                .src('https://patchwiki.biligame.com/images/ys/0/0c/p9khnkc2qxezjcsy2yqn1t1608iq7df.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/09/24/258999284/af6e40020a01e57e5bf16ed76dfadd97_2412715488042159947.png')
                .elemental().damage(2).cost(3).handle(() => ({ status: 115061 })),
            skill('狂言·式乐五番').description('{dealDmg}\\；如果角色附属有【sts115061】，则将其移除并使此伤害+1。')
                .src('https://patchwiki.biligame.com/images/ys/3/31/jq8wshhifimtmgedysk1xlscepp9d6l.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/09/24/258999284/9b7fa91d73564e2cb0cbbbc0d1b75cb3_8357319180909129225.png')
                .burst(3).damage(7).cost(3).handle(event => {
                    const sts115061 = event.hero.heroStatus.get(115061);
                    return { addDmgCdt: isCdt(sts115061, 1), exec: () => sts115061?.dispose() }
                })
        ),

    1507: () => hero(320).name('早柚').since('v4.4.0').offline('v5').inazuma().anemo().claymore()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/25/258999284/7ba293dd475e123f98a89e2c6448c22d_2852763407290233167.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/9f7f3f7d1794d4d58b3bce4ba311c170.png')
        .normalSkill('忍刀·终末番')
        .skills(
            skill('呜呼流·风隐急进').description('{dealDmg}，本角色[准备技能]：【rsk15074】。；如果当前技能引发了扩散，则【rsk15074】将改为造成被扩散元素的伤害。')
                .src('https://patchwiki.biligame.com/images/ys/f/f1/nft00ohrbmn6j4hqssftn7kh4ha3nk5.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/01/25/258999284/1b3691e9a037a54d02076135237d2925_8714311620973409736.png')
                .elemental().damage(1).cost(3).handle(event => ({ status: [[115071, event.swirlEl]] })),
            skill('呜呼流·影貉缭乱').description('{dealDmg}，召唤【smn115072】。')
                .src('https://patchwiki.biligame.com/images/ys/7/74/6cc1al7p5kum4yuwp7rtqt6ymv0gl9y.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/01/25/258999284/3457c9ea9df5a90c56a5be0d8e30482b_4898602838938710962.png')
                .burst(2).damage(1).cost(3).handle(() => ({ summon: 115072 }))
        ),

    1508: () => hero(282).name('琳妮特').since('v4.3.0').offline('v5').fontaine(HERO_TAG.ArkheOusia).fatui().anemo().sword()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/138a3a7a50a96267097824590e869fe1_5113881666208140363.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/a9748bebc335c1ae1931f633742f818e.png')
        .normalSkill('迅捷礼刺剑')
        .skills(
            skill('谜影障身法').description('{dealDmg}，本回合第一次使用此技能、且自身生命值不多于8时，治疗自身2点，但是附属【sts115081】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/b2ba9e68ed4a405e54b4786ecac7c3e3.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/2d696e8b97e9fe9fb4572a81786780d6_2735599059161740228.png')
                .elemental().damage(3).cost(3).handle(event => {
                    const { hero: { hp }, skill: { useCntPerRound }, talent, cmds } = event;
                    const cdt = hp <= 8 && useCntPerRound == 0;
                    const isTalent = talent && useCntPerRound == 1;
                    if (isTalent) cmds.switchBefore(true);
                    return {
                        heal: isCdt(cdt, 2),
                        status: isCdt(cdt, 115081),
                        addDmgCdt: isCdt(isTalent, 2),
                    }
                }),
            skill('魔术·运变惊奇').description('{dealDmg}，召唤【smn115082】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/20bd958ebc8383c98bfff1c6620deade.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/6f97ce81f1862b031947b8a82ec8c680_8034117038151757666.png')
                .burst(2).damage(2).cost(3).handle(() => ({ summon: 115082 }))
        ),

    1509: () => hero(349).name('珐露珊').since('v4.6.0').sumeru().anemo().bow()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/df01c4398360e3884ceef43d0717699d_6350296313348675536.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/0e689ff47e1651bd6178bcc6192b5a11.png')
        .normalSkill('迴身箭术')
        .skills(
            skill('非想风天').description('{dealDmg}，本角色附属【sts115091】。')
                .src('https://patchwiki.biligame.com/images/ys/a/a5/a1tqqztvc2osslkg9s3oatxesdw8zdm.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/7fb2f931bdb1d001003ac18fa8c5a042_180586662624215779.png')
                .elemental().damage(3).cost(3).handle(() => ({ status: 115091 })),
            skill('抟风秘道').description('{dealDmg}，召唤【smn115093】。')
                .src('https://patchwiki.biligame.com/images/ys/c/ca/da9v501c8j71zqew4flylr7hmqq5r31.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/c992b62ec652ce301ab6e9895aac1284_9109457382282902369.png')
                .burst(2).damage(1).cost(3).handle(event => ({ summon: [[115093, !!event.talent]] }))
        ),

    1510: () => hero(408).name('闲云').since('v5.0.0').offline('v4').maxHp(11).maxHp(10, 'v6.6.0', 'v4').liyue().anemo().catalyst()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/08/27/258999284/25d2e76748611db680909e98c1629e41_2183137475204023064.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u9b0pg/895c928cc596421e6ecb3e12a8f9ff5d.png')
        .normalSkill('清风散花词')
        .skills(
            skill('朝起鹤云').description('{dealDmg}，生成【sts115101】，本角色附属【sts115104】。')
                .src('https://patchwiki.biligame.com/images/ys/6/6d/ri0edrmy086b2ia85dya1xh5x7thc22.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/08/27/258999284/1914d2cb4199cd49e28604f105b1e57d_5159935908470746953.png')
                .elemental().damage(1).damage(2, 'v5.4.0', 'v4').cost(3).handle(() => ({ status: [115101, 115104] })),
            skill('暮集竹星').description('{dealDmg}，治疗所有我方角色1点，生成手牌【crd115102】。')
                .src('https://patchwiki.biligame.com/images/ys/1/1c/qartvv52tlakx38vhaucxgm3zb9xlnn.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/08/27/258999284/9defe82ef629b59ef3c373d3ba64e492_2031181392714657327.png')
                .burst(2).damage(1).cost(3).handle(({ heros, cmds }) => (cmds.getCard(1, { card: 115102 }), { heal: 1, hidxs: heros.allHidxs() }))
        ),

    1511: () => hero(479).name('恰斯卡').since('v5.7.0').natlan().anemo().bow()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/06/17/258999284/8a7080b824a2cc2bebb4dc696f354ec0_1125758293638464105.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6851f3bc/9108fdad84c0005ae0f4acd5b1e73f06.png')
        .normalSkill('迷羽流击')
        .skills(
            skill('灵缰追影').description('{dealDmg}，抓1张牌。；本角色附属【crd115112】，进入【sts115111】，并获得2点「夜魂值」。（角色进入【sts115111】后不可使用此技能）；【我方接下来2次「切换角色」时：】抓1张牌。')
                .src('https://patchwiki.biligame.com/images/ys/c/ce/30gw2p8argyztwc3bkcu8ywk8rcw102.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/06/17/258999284/a17eb41be64eca6dd82798d28c726016_647712972431004942.png')
                .elemental().damage(1).cost(3).handle(({ hero: { heroStatus }, cmds }) => (
                    cmds.getCard(1).getStatus(115111).getNightSoul(2), {
                        equip: 115112,
                        status: 115118,
                        isForbidden: heroStatus.has(STATUS_TYPE.NightSoul),
                    })),
            skill('索魂命袭').description('{dealDmg}，对敌方所有后台角色造成1点穿透伤害，并抓3张牌。')
                .src('https://patchwiki.biligame.com/images/ys/4/47/c00k2jsyfpdgrf5w14na5o4p9v30jxj.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/06/17/258999284/37086ae15e5cd7d9beafd2a1e8f3e715_9061455789109395645.png')
                .burst(2).damage(1).cost(3).handle(({ cmds }) => (cmds.getCard(3), { pdmg: 1 })),
            skill('追影弹').description('对局开始时，将6枚【crd115113】随机放置进牌库。')
                .src('https://patchwiki.biligame.com/images/ys/e/e1/m7tb5ulf4v5dw57zmzaouy5p11mvfz5.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/06/17/258999284/b9d46ecac92d7c3463f2f8a36a986623_8667629559957280935.png')
                .explain(...Array.from({ length: 4 }, (_, i) => `botcrd${115114 + i}`))
                .passive().handle(({ cmds }) => (cmds.addCard(6, 115113), { triggers: 'game-start' }))
        ),

    1512: () => hero(492).name('蓝砚').since('v5.8.0').maxHp(11).maxHp(10, 'v7.3.0').liyue().anemo().catalyst()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/b448ace8a6f21314b0d097cd40811bbb_4959882338856335294.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/688960cf/ece87337c909371117827acffcab8245.png')
        .normalSkill('玄鸾画水')
        .skills(
            skill('凤缕随翦舞').description('生成2层【sts115121】，获得1层【sts169】，并{dealDmg}，如果此技能引发了扩散，则额外生成1层【sts115121】。')
                .src('https://patchwiki.biligame.com/images/ys/0/02/iesatcgjl13ypmqpdw9mhaazb5iq7bv.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/7602c02144feb3599e5b206166b63123_1875732569118149069.png')
                .elemental().damage(1).cost(3).handle(({ swirlEl }) => ({ statusPre: [[115121, 2 + +!!swirlEl], 169] })),
            skill('鹍弦踏月出').description('{dealDmg}，生成2层【sts115121】。')
                .src('https://patchwiki.biligame.com/images/ys/0/0e/fjngp9l9w9pn1jkmyi75qjysci64c3c.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/2db09430be95c661c83aa254fc35aab8_3414318415429015440.png')
                .burst(2).damage(3).cost(3).handle(() => ({ status: [[115121, 2]] }))
        ),

    1513: () => hero(493).name('鹿野院平藏').since('v5.8.0').inazuma().anemo().catalyst()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/50fe377d9473ff764e55d84a5d7f3713_3264680029972686325.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/688960cf/b5fcf0e958998b853a34ccee37f35aef.png')
        .normalSkill('不动流格斗术')
        .skills(
            skill('勠心拳').description('[准备技能]：【rsk15135】。')
                .src('https://patchwiki.biligame.com/images/ys/2/20/07procgc99pweylzwcaucr8f14p9q3w.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/801abac38b832f558caa5e9640bc77b5_663641721514699737.png')
                .elemental().cost(3).variables('addDmg').handle(({ hero: { heroStatus }, skill }) => {
                    const isTriggered = (heroStatus.getUseCnt(115132)) >= 2;
                    return {
                        status: 115131,
                        isQuickAction: isTriggered,
                        exec: () => isTriggered && (skill.variables.addDmg = +isTriggered),
                    }
                }),
            skill('聚风蹴').description('{dealDmg}，如果此技能引发了[风元素相关反应]，则敌方出战角色附属对应元素的【nbotsts115130】。')
                .src('https://patchwiki.biligame.com/images/ys/8/81/ttxakaegstyr11q50wcz5uz9baj98h7.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/ca9e299b07cc179ac411d9b0f5c6583e_8866803548218067355.png')
                .explain(...Array.from({ length: 4 }, (_, i) => `botsts${115133 + i}`))
                .burst(2).damage(4).cost(3).handle(({ swirlEl }) => ({ statusOppo: isCdt(swirlEl, 115132 + ELEMENT_CODE[swirlEl!]) })),
            skill('反论稽古').description('【我方引发了[风元素相关反应]后：】自身附属1层【sts115132】。')
                .src('https://patchwiki.biligame.com/images/ys/c/cf/fxstkg5k4y169yhg8mj5i1n2gi5wai2.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/d1db770d4ab115ce695b64ca52fa2d0a_2093284852495190270.png')
                .passive().handle(() => ({ triggers: ['elReaction-Anemo', 'other-elReaction-Anemo'], status: 115132 }))
        ),

    1514: () => hero(507).name('梦见月瑞希').since('v6.0.0').maxHp(12).maxHp(10, 'v7.3.0').inazuma().anemo().catalyst()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/09/09/258999284/54c4091eb968d13ee0badf57e2f81cb3_406792605011322985.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/68c0b1b4/4e5c79477c8cfc62faf2926d6da5d338.png')
        .normalSkill('梦我梦心')
        .skills(
            skill('秋沙歌枕巡礼').description('{dealDmg}，自身附属【sts115141】。')
                .src('https://patchwiki.biligame.com/images/ys/0/09/i8hgtjecul2n3a0ttf2ijwu6mib8rc8.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/09/09/258999284/abe5eb59a21fdf49f4cb90909157b9bb_1293806030185619412.png')
                .elemental().damage(2).cost(3).handle(() => ({ status: 115141 })),
            skill('安乐秘汤疗法').description('{dealDmg}，生成1张【crd115142】，将其置于我方牌组顶部，并召唤【smn115143】。')
                .src('https://patchwiki.biligame.com/images/ys/0/09/i8hgtjecul2n3a0ttf2ijwu6mib8rc8.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/09/09/258999284/3f88bf3940047ec5c272d5a42682fb9e_1499047667187194260.png')
                .burst(2).damage(3).cost(3).handle(({ cmds }) => (cmds.addCard(1, 115142, { scope: 1 }), { summon: 115143 }))
        ),

    1515: () => hero(522).name('伊法').since('v6.1.0').natlan().anemo().catalyst()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/10/21/258999284/e3d934fc0300c7e7cf28202538c171ee_9058086577125861662.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/68f81ec5/3fb3bfa2ea58ca226538dfe54703ea45.png')
        .normalSkill('祛风妙仪')
        .skills(
            skill('空天疾护').description('{dealDmg}，自身进入【sts115151】，获得2点「夜魂值」，并附属【crd115152】。（角色进入【sts115151】后不可使用此技能）')
                .src('https://patchwiki.biligame.com/images/ys/3/33/oa27ioa4arhh43owp0rn37fi5yyw27i.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/10/21/258999284/b2d1b7b516530565e722ded4abf10751_7101356055499665736.png')
                .elemental().damage(2).damage(1, 'v7.0.0').cost(3).cost(2, 'v7.0.0').handle(({ cmds, hero: { heroStatus } }) => (
                    cmds.getStatus(115151).getNightSoul(2), {
                        equip: 115152,
                        isForbidden: heroStatus.has(STATUS_TYPE.NightSoul),
                    })),
            skill('复合镇静域').description('{dealDmg}，治疗我方受伤最多的角色2点。如果此技能引发了[风元素相关反应]，则敌方出战角色附属对应元素的【sts115150】。')
                .src('https://patchwiki.biligame.com/images/ys/2/20/3te5vpwe3cuf00eyu206wiwu5rp9xku.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/10/21/258999284/0179cb3d8dc090c33ea8dcb1f2f23367_6900272809255141821.png')
                .explain(...Array.from({ length: 4 }, (_, i) => `botsts${115153 + i}`))
                .burst(2).damage(2).cost(3).handle(event => {
                    const { cmds, swirlEl } = event;
                    cmds.heal(2, { target: CMD_MODE.MaxHurt });
                    return { statusOppo: isCdt(swirlEl, 115152 + ELEMENT_CODE[swirlEl!]) }
                })
        ),

    1516: () => hero(609).name('雅珂达').since('v7.0.0').nodkrai().anemo().bow()
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a7ba97d/52fc36122f134be0cd5a866931d2c653.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a7ba981/9635bbc19193933b7a27d0357c902480.png')
        .normalSkill('见机行矢')
        .skills(
            skill('奇策·财富分配方案').description('{dealDmg}，生成1层【sts170】，我方切换到下一个角色。如果手牌中没有任意元素的【crd115161】，则生成手牌【crd115161】\\；否则，赋予手牌中所有的【crd115161】【sts202】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/692f7dca/2d038a9823acb6c19b9b64a1113d40dd.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/08/11/258999284/473b9d6e9cce0e96a6568a73b2e0d7e1_2316932406957393253.png')
                .elemental().damage(2).cost(3).handle(event => {
                    const { hcards, cmds } = event;
                    cmds.getStatus(170).switchAfter();
                    const cids = [115161, 115162, 115163, 115164, 115165];
                    const hcids = new Set(hcards.map(c => c.id));
                    if (cids.some(c => hcids.has(c))) cmds.getStatus(202, { card: cids });
                    else cmds.getCard(1, { card: 115161 });
                }),
            skill('秘器·猎人的七道具').description('{dealDmg}，生成【sts115166】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a7ba982/f99470c649ad33a4815785212069a858.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/08/11/258999284/aa59cd0248b7a3153875b439fcf9b1d8_261920758538524973.png')
                .burst(2).damage(3).cost(3).handle(() => ({ status: 115166 })),
            skill('月兆祝赐·檐上趱行').description('战斗开始时，生成手牌【crd115161】。；我方触发月曜反应或扩散反应后，使我方手牌中所有【crd115161】附着【sts202】。（每回合2次）')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a7ba982/53af108201d227e415549056dfbdbb1a.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/08/11/258999284/cbf6e3936d764b028ec0dacc30779bca_7291016373047764987.png')
                .passive().perCnt(2).handle(event => {
                    const { trigger, cmds, skill } = event;
                    if (trigger == 'game-start') return { triggers: trigger, exec: () => cmds.getCard(1, { card: 115161 }) }
                    if (skill.perCnt <= 0) return;
                    cmds.getStatus(202, { card: [115161, 115162, 115163, 115164, 115165] });
                    return { triggers: ['elReaction-Lunar', 'Swirl', 'other-elReaction-Lunar', 'other-Swirl'], exec: () => skill.minusPerCnt() }
                })
        ),

    1517: () => hero(630).name('法尔伽').since('v7.2.0').maxHp(11).maxHp(12, 'v7.3.0').mondstadt().anemo().claymore()
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6aea677c/67d80f54c9f2ea86ec009ceb73b3f24d.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6aea6780/743e951d71a96e5aa3a56a192880ffc5.png')
        .normalSkill('西风剑术·流光之舞')
        .skills(
            skill('烈风终坠').description('{dealDmg}，自身附属【sts115171】，若我方场上存在火/水/雷/冰元素角色时，自身按照此优先级附属对应元素附魔。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/699e3486/ee6b5523d3153ecbf7696152bbf8cb54.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/11/03/258999284/0b494f4ee192e365a706250c2571d23b_7255811472178972704.png')
                .elemental().damage(1).cost(3).handle(event => {
                    const status = [115171];
                    const elements = [ELEMENT_TYPE.Pyro, ELEMENT_TYPE.Hydro, ELEMENT_TYPE.Electro, ELEMENT_TYPE.Cryo];
                    const elIdx = elements.findIndex(el => event.heros.some(h => h.element == el));
                    if (elIdx > -1) status.push([175, 174, 176, 173][elIdx]);
                    return { status }
                }),
            skill('我即朔风').description('{dealDmg}，若我方场上存在火/水/雷/冰元素角色时，按照此优先级改为造成对应的元素伤害。此技能结束后，再造成2点[风元素伤害]。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6aea6781/b3c0764a27860e34eb89d923e8fb5fb2.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/11/03/258999284/118e12cbd96a8aed46a14f7c010f4710_8902276364557338472.png')
                .burst(3).damage(3).cost(3).handle(event => {
                    const { cmds, heros, skill: { damage } } = event;
                    const elements = [ELEMENT_TYPE.Pyro, ELEMENT_TYPE.Hydro, ELEMENT_TYPE.Electro, ELEMENT_TYPE.Cryo];
                    const dmgElement = elements.find(el => heros.some(h => h.element == el));
                    if (dmgElement) cmds.attack(damage, dmgElement);
                    return { status: 115179 }
                })
        ),

    1601: () => hero(42).name('凝光').offline('v1').liyue().geo().catalyst()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/6105ce8dd57dfd2efbea4d4e9bc99a7f_3316973407293091241.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/69b48f96666e12872c81087955a4abcb.png')
        .normalSkill('千金掷')
        .skills(
            skill('璇玑屏').description('{dealDmg}，生成【sts116011】。')
                .src('https://patchwiki.biligame.com/images/ys/c/c7/fhhajrw49bck487xgc9tm832v1lydan.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/e16efaaa1d7a4e0e50c2df84b5870ea3_8679057305261038668.png')
                .elemental().damage(2).cost(3).handle(() => ({ status: 116011 })),
            skill('天权崩玉').description('{dealDmg}，如果【sts116011】在场，就使此伤害+2。')
                .src('https://patchwiki.biligame.com/images/ys/a/a7/3s4vt3i6mu5kopy55xern2tdvq2tl2a.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/2930a6e689cea53607ab586a8cde8c97_8943298426488751810.png')
                .burst(3).damage(6).cost(3).handle(event => ({ addDmgCdt: isCdt(event.combatStatus.has(116011), 2) }))
        ),

    1602: () => hero(43).name('诺艾尔').offline('v1').maxHp(12).maxHp(10, 'v5.5.0', 'v1').mondstadt().geo().claymore()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/e985b9bc4ec19c9e982c5b018ebbd74e_3315904207091435338.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/a1163fe769ec8e0e244e952e8f7c9f9d.png')
        .normalSkill('西风剑术·女仆')
        .skills(
            skill('护心铠').description('{dealDmg}，生成【sts116021】。')
                .src('https://patchwiki.biligame.com/images/ys/d/de/bfodvzfdm75orbjztzb2tu29vc1cr2f.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/1b0a3de6e27ee7758a947371fb4789ad_6207555536600733923.png')
                .elemental().damage(1).cost(3).handle(() => ({ status: 116021 })),
            skill('大扫除').description('{dealDmg}，本角色附属【sts116022】。')
                .src('https://patchwiki.biligame.com/images/ys/6/62/5drxd3veuo8k8peke518xe7kyfxl4yr.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/e3847d4db2fd91fcd97388ab950598fd_6553932389060621914.png')
                .burst(2).damage(4).cost(4).handle(() => ({ status: 116022 }))
        ),

    1603: () => hero(44).name('钟离').since('v3.7.0').offline('v2').maxHp(12).maxHp(10, 'v5.5.0', 'v2').liyue().geo().polearm()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/025bfe8320c376254bec54a9507ad33a_604601120081367211.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/1f8e8ca48f32c190a937fc519e706b92.png')
        .normalSkill('岩雨')
        .skills(
            skill('地心').description('{dealDmg}，召唤【smn116031】。')
                .src('https://patchwiki.biligame.com/images/ys/e/ee/k5fhv7fxeg9ofaauivue65iid8mh7ou.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/71af9d46cf47c0b17aabf4805341cfb2_8343080343050934571.png')
                .elemental().damage(1).cost(3).handle(() => ({ summon: 116031 })),
            skill('地心·磐礴').description('{dealDmg}，召唤【smn116031】，生成【sts116032】。')
                .src('https://patchwiki.biligame.com/images/ys/6/6b/4gtr1hu4msb4sulc3tpaq3k7uwvjo9d.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/d89ebbeba3f31335d3ccf495fa29adf6_1138994566223638735.png')
                .elemental().damage(3).cost(5).handle(() => ({ summon: 116031, status: 116032 })),
            skill('天星').description('{dealDmg}，目标角色附属【sts116033】。')
                .src('https://patchwiki.biligame.com/images/ys/a/a3/isu08rwkjyir4rbkc3rk2bk15ko8y7a.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/03c6245c3468e7d518e1292ac0f22c5a_8147918389515243613.png')
                .burst(3).damage(4).cost(3).handle(() => ({ statusOppo: 116033 }))
        ),

    1604: () => hero(45).name('阿贝多').since('v4.0.0').offline('v2').maxHp(12).maxHp(10, 'v5.7.0', 'v2').mondstadt().geo().sword()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/08/12/82503813/5ec1824cea9aad20a4e2ddca9f4b090e_8072421465872569194.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/5bc8d6153d2a0f33252114d8c0754a23.png')
        .normalSkill('西风剑术·白')
        .skills(
            skill('创生法·拟造阳华').description('召唤【smn116041】。')
                .src('https://patchwiki.biligame.com/images/ys/4/49/7juclt9sdhys5cqpsszabbcgvr80onv.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/08/02/82503813/d74358fdddc26940e736836760dd7c94_829927587434288065.png')
                .elemental().cost(3).handle(() => ({ summon: 116041 })),
            skill('诞生式·大地之潮').description('{dealDmg}。如果【smn116041】在场，就使此伤害+2。')
                .src('https://patchwiki.biligame.com/images/ys/b/b7/jtvi7qufpjdnlob7t4vj8afpbqxi9w8.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/08/02/82503813/75d7ab3b57d9db6cee911be55e21a4a0_3851331594331778687.png')
                .burst(2).damage(4).cost(3).handle(event => ({ addDmgCdt: isCdt(event.summons.has(116041), 2) }))
        ),

    1605: () => hero(46).name('荒泷一斗').since('v3.6.0').offline('v3').inazuma().geo().claymore()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/04/11/12109492/0f6a96fb219e919f92c2768dd4a8d17d_2763599020845762537.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/a7f896027d32b91c3cbab7a77d53b62e.png')
        .normalSkill('喧哗屋传说')
        .skills(
            skill('魔杀绝技·赤牛发破！').description('{dealDmg}，召唤【smn116051】，本角色附属【sts116054】。')
                .src('https://patchwiki.biligame.com/images/ys/a/a5/3jpx4gxudn54mk2ll6v5mxl0hqrt3e5.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2023/03/28/12109492/b4b64a69f56b22af463637781ef1c035_1284380292638397340.png')
                .elemental().damage(1).cost(3).handle(() => ({ summon: 116051, status: 116054 })),
            skill('最恶鬼王·一斗轰临！！').description('{dealDmg}，本角色附属【sts116053】。')
                .src('https://patchwiki.biligame.com/images/ys/0/08/al3ofu1w19zdogu1bf0pqvj7qjx9nc4.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2023/03/28/12109492/ba4c88cde04f2cd06944ddcda99c5475_7502957554265579801.png')
                .burst(3).damage(4).damage(5, 'v4.2.0').cost(3).handle(() => ({ status: 116053 }))
        ),

    1606: () => hero(283).name('五郎').since('v4.3.0').offline('v3').inazuma().geo().bow()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/a7a11aafd2166bd18514eb85107bbe6f_8372190332816763613.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/25cce22b0e3bb52323b98ca51942645c.png')
        .normalSkill('呲牙裂扇箭')
        .skills(
            skill('犬坂吠吠方圆阵').description('{dealDmg}，生成【sts116061】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/82cfdcfa18c2ac51c7d7c80ad271b850.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/3d25c8d7ea6541f2b0873f0dad5892a0_8644416094552727288.png')
                .elemental().damage(2).cost(3).handle(() => ({ status: 116061 })),
            skill('兽牙逐突形胜战法').description('{dealDmg}，生成【sts116061】，召唤【smn116062】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/0d85c76bf3b545043bed5237d3713569.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/44d2af6450e8e7b56f1108e96609754c_6106169218939314736.png')
                .burst(2).damage(2).cost(3).handle(() => ({ status: 116061, summon: 116062 }))
        ),

    1607: () => hero(366).name('云堇').since('v4.7.0').offline('v4').liyue().geo().polearm()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/03/258999284/1d2e9fbd3e021de0c2e944e9c3dbfab3_8286048443691981221.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/e293da3c41de47ddc78daf4af1950a32.png')
        .normalSkill('拂云出手')
        .skills(
            skill('旋云开相').description('生成【sts116073】，本角色附属【sts116071】并[准备技能]：【rsk16074】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/1800fefaf04f62c348cfecf558a0d573.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/03/258999284/9653b6a5d3fda17c3e8443962584b311_4509508959084319555.png')
                .elemental().cost(3).handle(() => ({ status: [116073, 116072, 116071] })),
            skill('破嶂见旌仪').description('{dealDmg}，生成3层【sts116073】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/4fbd00e2cf6f2931fdf7c1d3c3f3d196.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/03/258999284/289c56363620f16b7372fc097b9a9883_846777564977909040.png')
                .burst(2).damage(3).damage(2, 'v4.8.0').cost(3).handle(() => ({ status: [[116073, 3]] }))
        ),

    1608: () => hero(396).name('娜维娅').since('v4.8.0').offline('v5').fontaine(HERO_TAG.ArkheOusia).geo().claymore()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/4c23484ade8f496c7bbf790a1dd43d30_170105147546023510.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/684bdd3ce161df1f5acb5ddc4aa59505.png')
        .normalSkill('直率的辞绝')
        .skills(
            skill('典仪式晶火').description('{dealDmg}，本角色附属【sts116084】\\；从手牌中[舍弃]至多5张【crd116081】，每[舍弃]1张都使此伤害+1并抓1张牌。')
                .src('https://patchwiki.biligame.com/images/ys/7/71/nfo33f6mtxhgnz8i0a2sy8sgmv15fwm.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/d0dcd28c67d7d98130a278f53fcb774c_2487646826758507883.png')
                .elemental().damage(3).cost(3).handle(event => {
                    const { hcards, cmds } = event;
                    const cnt = Math.min(5, hcards.filter(c => c.id == 116081).length);
                    cmds.discard({ cnt, card: 116081 }).getCard(cnt)
                    return { addDmgCdt: cnt, status: 116084 }
                }),
            skill('如霰澄天的鸣礼').description('{dealDmg}，对所有敌方后台角色造成1点[穿透伤害]。召唤【smn116082】，生成1张【crd116081】加入手牌。')
                .src('https://patchwiki.biligame.com/images/ys/4/47/8e1kz8l4bi9oqq01b9het09tpn9ssso.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/7ae275333bb0c81948bea2c0d00a23aa_778675072682900471.png')
                .burst(2).damage(1).cost(3).handle(({ cmds }) => (cmds.getCard(1, { card: 116081 }), { pdmg: 1, summon: 116082 })),
            skill('互助关系网').description('【敌方角色受到结晶反应伤害后：】生成3张【crd116081】，随机置入我方牌库中。')
                .description('【敌方角色受到结晶反应伤害后：】生成1张【crd116081】，加入手牌。', 'v5')
                .src('https://patchwiki.biligame.com/images/ys/6/6c/l8wc2drm8xfqy6r6xx67wdz4v9juh71.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/9a263a986264889c557bf0d205e8c7a8_1252019379378683321.png')
                .passive().handle((event, ver) => {
                    const { cmds } = event;
                    if (ver.isOffline) cmds.getCard(1, { card: 116081 });
                    else cmds.addCard(3, 116081);
                    return { triggers: 'Crystallize-oppo' }
                })
        ),

    1609: () => hero(420).name('千织').since('v5.1.0').inazuma().geo().sword()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/0c071f2c9c3766e11e8c78b4fec8bcfa_5816124722791875404.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u539vg/3c860e49ed049afab518114f5639b046.png')
        .normalSkill('心织刀流')
        .skills(
            skill('羽袖一触').description('从3个【nbotsmn116097】中[挑选]1个召唤。')
                .src('https://patchwiki.biligame.com/images/ys/c/c1/o1q0bq8i2xiqwwtzpadn62ht0f1mk92.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/8ef27719f84860001bce5a1f5df2dcd3_8474447068629975560.png')
                .elemental().cost(3).explain(...Array.from({ length: 6 }, (_, i) => `botsmn${116091 + i}`)).handle(event => {
                    const { talent, cmds } = event;
                    cmds.pickCard(talent ? 4 : 3, CMD_MODE.Summon, { card: [116091, 116092, 116093, 116095, 116096] });
                    return { summonPre: isCdt(!!talent, 116094) }
                }),
            skill('二刀之形·比翼').description('{dealDmg}。')
                .src('https://patchwiki.biligame.com/images/ys/0/02/cdpd5piic1usrgyidali0ij8m5gcu4h.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/6b70159787ab6231003590f7ec5309d2_291726310963939149.png')
                .burst(2).damage(5).cost(3)
        ),

    1610: () => hero(461).name('卡齐娜').since('v5.5.0').natlan().geo().polearm()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/755fa9ad709e60e4a6252018bccf0212_3836323857297098657.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/67e335b0/b6befd776c5917647591dc26e9925785.png')
        .normalSkill('嵴之啮咬')
        .skills(
            skill('出击，冲天转转！').description('本角色附属【crd116102】，并进入【sts116104】，并获得2点「夜魂值」。（角色进入【sts116104】后不可使用此技能）')
                .src('https://patchwiki.biligame.com/images/ys/3/3e/o36jizt96zeb1iil8vg0mgtwd1dnwmr.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/11c22191b14034fbacc64b4476ea03a1_8778532385562478186.png')
                .elemental().cost(2).handle(({ hero: { heroStatus }, cmds }) => (
                    cmds.getStatus(116104).getNightSoul(2), {
                        equip: 116102,
                        isForbidden: heroStatus.has(STATUS_TYPE.NightSoul),
                    })),
            skill('现在，认真时间！').description('{dealDmg}，生成【sts116101】。')
                .src('https://patchwiki.biligame.com/images/ys/9/95/ik3phxdr9icvfhohdju4ryyx1ewp9h2.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/3212cc83c9970f4e0e6f7e149fbc5ec8_7653177718325263666.png')
                .burst(2).damage(3).cost(3).handle(() => ({ status: 116101 }))
        ),

    1611: () => hero(470).name('希诺宁').since('v5.6.0').maxHp(12).maxHp(10, 'v6.0.0').natlan().geo().sword()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/05/06/258999284/57bd20405cce28ef0e76bb4edcf50139_848653401769182967.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/681a94af/4ca1622d72a6dfb024393a85485c7ef3.png')
        .normalSkill(skill => skill('锐锋攫猎').description('若自身附属【sts116111】，则回复1点「夜魂值」。')
            .handle(({ cmds }) => cmds.getNightSoul().res))
        .skills(
            skill('音火锻淬').description('本角色附属【crd116112】，进入【sts116111】并获得1点「夜魂值」。（角色进入【sts116111】后不可使用此技能）')
                .src('https://patchwiki.biligame.com/images/ys/2/21/kr1booceklshoie2ibpya9rri553pin.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/05/06/258999284/bfef7ae61e6a66cf65676de9d5d629c2_7377885707934929218.png')
                .elemental().cost(2).handle(({ hero: { heroStatus }, cmds }) => (
                    cmds.getStatus(116111).getNightSoul(), {
                        equip: 116112,
                        isForbidden: heroStatus.has(STATUS_TYPE.NightSoul),
                    })),
            skill('豹烈律动！').description('{dealDmg}，抓1张牌，并且治疗我方受伤最多的角色1点。每层【sts116113】额外抓1张牌，每层其他属性的【源音采样】额外治疗1点。')
                .src('https://patchwiki.biligame.com/images/ys/9/99/7t1wr991s8zzctfskenrhjagtj5l6bg.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/05/06/258999284/22421a5b3ae18db603f872689c0e11bc_752137491273388613.png')
                .burst(2).damage(2).cost(3).handle(event => {
                    const { cmds, hero: { heroStatus } } = event;
                    cmds.getCard(1 + (getObjById(heroStatus, 116113)?.useCnt ?? 0));
                    const heal = 1 + heroStatus.filter(s => [116114, 116115, 116116, 116117].includes(s.id)).reduce((a, c) => a + c.useCnt, 0);
                    cmds.heal(heal, { target: CMD_MODE.MaxHurt });
                }),
            skill('「源音采样」').description('战斗开始时，初始生成3层【sts116113】，若我方存在火、水、冰、雷的角色，则将1层【sts116113】转化为对应元素的「源音采样」。')
                .src('https://patchwiki.biligame.com/images/ys/e/ee/h84gvy0q7f90zsthhibu7hl8w9qxhyu.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/05/06/258999284/21cda0957fb4318fbc22e24c08107d96_3568076944477539463.png')
                .passive().handle(event => {
                    const stsId = [, 116116, 116114, 116115, 116117, , 116113];
                    const otherHeroElement = event.heros.filter(h => h.id != 1611).map(h => stsId[ELEMENT_CODE[h.element]] ?? 116113);
                    return { triggers: 'game-start', status: [116113, ...otherHeroElement] }
                })
        ),

    1612: () => hero(621).name('叶洛亚').since('v7.1.0').nodkrai().geo().polearm()
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6ab3168d/972f565dbba9de910e00adf6baa9096a.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6ab31694/bfc7b6b56e4623431a1da7ea77546cd6.png')
        .normalSkill('守誓枪术')
        .skills(
            skill('衔莺破晓').description('{dealDmg}，生成手牌【crd116121】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6966dce5/3972d09a057110aad73f0cbc620043f1.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/09/23/258999284/91135acdc5d8a24121211fc434225ab1_8258851416406466058.png')
                .elemental().damage(3).cost(3).handle(({ cmds }) => cmds.getCard(1, { card: 116121 }).res),
            skill('鉴照无影').description('{dealDmg}，生成可用次数为3的【sts116122】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6ab31695/5ff94e3e0cabccb0f57ef2da9edced9d.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/09/23/258999284/b695558c72b1a96b047816a15127e8f8_2521393319278714752.png')
                .burst(2).damage(3).cost(3).handle(() => ({ status: [[116122, 3]] })),
            skill('月兆祝赐·凌冬不凋').description('名称不存在于本局最初牌组的牌加入我方手牌时，获得1层【sts202】（每回合1次）')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6ab31695/b0e856fd9a34c6204f92f980463d1796.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/09/23/258999284/2b39ece80bce66725930455a3642f6a3_2135239171105743379.png')
                .passive().perCnt(1).handle(event => {
                    const { skill, hcard, cmds, playerInfo: { initCardIds } } = event;
                    if (skill.perCnt <= 0 || !hcard || initCardIds.includes(hcard.id) || hcard.currDiceCost == 0) return;
                    return {
                        triggers: 'getcard',
                        exec: () => {
                            if (skill.perCnt <= 0) return true;
                            skill.minusPerCnt();
                            cmds.getStatus(202, { card: hcard.entityId });
                        }
                    }
                })
        ),

    1613: () => hero(645).name('兹白').since('v7.4.0').liyue().geo().sword()
        .src('#')
        .avatar('#AvatarIcon_Zibai')
        .normalSkill('金铗点桂')
        .skills(
            skill('天地忽然身').description('本角色附属【sts116131】。')
                .src('#',
                    '')
                .elemental().cost(2).handle(() => ({ status: 116131 })),
            skill('三垣威仪法').description('{dealDmg}，自动免费打出手牌中的3张【crd211】。')
                .src('#',
                    '')
                .burst(3).damage(5).cost(3).handle(({ cmds }) => cmds.useCard({ card: 211 }).repeat(2).res),
            skill('月兆祝赐·浮明若流').description('本局游戏中，敌方受到‹2›‹6›【结晶（水）反应】时，改为[月结晶]反应。；敌方受到[月结晶]反应后：为我方出战角色附属2层【sts210】。（每回合1次）')
                .src('#',
                    '')
                .passive().perCnt(1).handle(event => {
                    const { skill, trigger, playerInfo, cmds } = event;
                    if (trigger == 'game-start') {
                        playerInfo.isLunarCrystallize = true;
                        return { triggers: trigger, isNotAddTask: true }
                    }
                    if (skill.perCnt <= 0) return;
                    cmds.getStatus([[210, 2]]);
                    return { triggers: 'LunarCrystallize-oppo', exec: () => skill.minusPerCnt() }
                })
        ),

    1614: () => hero(638).name('莉奈娅').since('v7.3.0').maxHp(11).nodkrai().geo().bow()
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6b21d494/820dcb7b21103febc822c49123eb8095.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6b21d49b/663ca1d4dae393f111f95e91ccb2b566.png')
        .normalSkill('捕获方案')
        .skills(
            skill('对策·露米呀吼吼！').description('生成手牌【crd116143】。如果手牌中已有【crd116143】，则改为将随机1张【crd116143】转化为【crd116144】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/69d58cc0/35edb109029746ec11551076161445eb.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/12/16/258999284/4ab38ff23256c93aec18b7a82d7786bf_5776296344757356512.png')
                .elemental().cost(2).handle(event => {
                    const { cmds, hcards, random } = event;
                    if (hcards.every(c => c.id != 116143)) cmds.getCard(1, { card: 116143 });
                    else {
                        const [card] = random(hcards.filter(c => c.id == 116143));
                        cmds.convertCard(card.entityId, 116144);
                    }
                }),
            skill('备忘·绝境生存指南').description('{dealDmg}，治疗我方全体角色1点，生成手牌【crd116143】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6b21d49b/f144ed009b69e43db69fb4ef82a6c422.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/12/16/258999284/a37815387585b52987cd71834021f867_4987650991413557386.png')
                .burst(2).damage(2).cost(3).handle(event => {
                    const { cmds, heros } = event;
                    cmds.heal(1, { hidxs: heros.allHidxs() }).getCard(1, { card: 116143 });
                }),
            skill('月兆祝赐·栖地考察').description('本局游戏中，敌方受到‹2›‹6›【结晶（水）反应】时，改为[月结晶]反应。；【双方「召唤物」入场后：】我方获得【sts218】。（每回合1次）')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6b21d49b/157eaed83c3699b55ff1927d3fd82560.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/12/16/258999284/6231953e42d59e6f4158829194b9b16b_2555024058541990967.png')
                .passive().perCnt(1).handle(event => {
                    const { skill, trigger, playerInfo, cmds } = event;
                    if (trigger == 'game-start') {
                        playerInfo.isLunarCrystallize = true;
                        return { triggers: trigger, isNotAddTask: true }
                    }
                    if (skill.perCnt <= 0) return;
                    cmds.getStatus(218);
                    return { triggers: ['summon-generate', 'summon-generate-oppo'], exec: () => skill.minusPerCnt() }
                })
        ),

    1701: () => hero(47).name('柯莱').offline('v1').maxHp(11).maxHp(10, 'v6.3.0', 'v1').sumeru().dendro().bow()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/cca275e9c7e6fa6cf61c5e1d6768db9d_4064677380613373250.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/a0f79ba2105b03a5b72e01c14c1ee79c.png')
        .normalSkill('祈颂射艺')
        .skills(
            skill('拂花偈叶').description('{dealDmg}。')
                .src('https://patchwiki.biligame.com/images/ys/1/17/pr0uli0a3fs8r3qiotnnx0ikaeudmw4.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/1bfdd645a02ea655cf3d4fa34d468a36_6197207334476477244.png')
                .elemental().damage(3).cost(3).handle(event => {
                    const { talent } = event;
                    if (!talent || talent.perCnt <= 0) return;
                    return { status: 117012, exec: () => talent.minusPerCnt() };
                }),
            skill('猫猫秘宝').description('{dealDmg}，召唤【smn117011】。')
                .src('https://patchwiki.biligame.com/images/ys/c/ca/hthhze7cs9vq6uazr06lqu2dhserw7n.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/0b58649d9870ae67b3e956820f164d6f_5553345163926201274.png')
                .burst(2).damage(2).cost(3).handle(() => ({ summon: 117011 }))
        ),

    1702: () => hero(48).name('提纳里').since('v3.6.0').offline('v3').sumeru().dendro().bow()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2023/04/11/12109492/33a72f8ddf94c32c750dd7c5c75d928e_176590332162344255.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/0ca272d70321db004cae3cb271b330f3.png')
        .normalSkill('藏蕴破障')
        .skills(
            skill('识果种雷').description('{dealDmg}，本角色附属【sts117021】。')
                .src('https://patchwiki.biligame.com/images/ys/3/31/s5y6cir0ywerb7tr4jf6wol6c04853j.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2023/03/28/12109492/2c6ed232f35902bac751007dfa939cd5_4160841179457575513.png')
                .elemental().damage(2).cost(3).handle(() => ({ status: 117021 })),
            skill('造生缠藤箭').description('{dealDmg}，对所有敌方后台角色造成1点[穿透伤害]。')
                .src('https://patchwiki.biligame.com/images/ys/5/51/b0eieymbvfevi1ai796ect5s4eg9t84.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2023/03/28/12109492/417d1805fd1254e78a4b04530e33e066_3564804613469935798.png')
                .burst(2).damage(4).cost(3).handle(() => ({ pdmg: 1 }))
        ),

    1703: () => hero(49).name('纳西妲').since('v3.7.0').offline('v4').sumeru().dendro().catalyst()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/7bd8cbd84e026de8af13599573750f63_9093638409228219545.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/442b83b64081b49383de8f77e43eb80c.png')
        .normalSkill('行相')
        .skills(
            skill('所闻遍计').description('{dealDmg}，目标角色附属【sts117031】\\；如果在附属前目标角色已附属有【sts117031】，就改为对所有敌方角色附属【sts117031】。')
                .src('https://patchwiki.biligame.com/images/ys/8/8b/hfb5j6xnze5j5e5tmixhieq59y78fwn.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/ca47312e3d57bc47516b703e9a7d5615_6453606035541146217.png')
                .elemental().damage(2).cost(3).handle(event => {
                    const { eheros, eDmgedHero } = event;
                    const hidxs = isCdt(eDmgedHero.heroStatus.has(117031), eheros.allHidxs());
                    return { statusOppoPre: 117031, hidxs };
                }),
            skill('所闻遍计·真如').description('{dealDmg}，所有敌方角色附属【sts117031】。')
                .src('https://patchwiki.biligame.com/images/ys/6/64/qq68p4qre9yxfhxkn97q9quvgo3qbum.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/d30e1ee8bc69a2235f36b74ddda3832b_8853500709483692571.png')
                .elemental().damage(3).cost(5).handle(event => ({ statusOppoPre: 117031, hidxs: event.eheros.allHidxs() })),
            skill('心景幻成').description('{dealDmg}，生成【sts117032】。')
                .src('https://patchwiki.biligame.com/images/ys/b/b2/hiqeufp1d8c37jqo8maxpkvjuiu32lq.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/ab5d92e19144f4e483bce180409d0ecf_4393685660579955496.png')
                .burst(2).damage(4).cost(3).handle(event => {
                    const { talent, heros } = event;
                    const elements = heros.filter(h => h.hp > 0).map(h => h.element);
                    return { status: [[117032, !!talent, elements.includes(ELEMENT_TYPE.Hydro)]] }
                })
        ),

    1704: () => hero(50).name('瑶瑶').since('v4.1.0').offline('v2').liyue().dendro().polearm()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/09/24/258999284/a351e4595bfcbec661319951fd9bc7c1_739695784762644208.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/4cf30a41392384d709e3d958a29dfab0.png')
        .normalSkill('颠扑连环枪')
        .skills(
            skill('云台团团降芦菔').description('召唤【smn117041】。')
                .src('https://patchwiki.biligame.com/images/ys/b/b9/1kp0f3qy6c5glhcphgbxi3nze2nq695.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/09/24/258999284/73c9611548f96cbcaaa820548576ff81_266542015961172436.png')
                .elemental().cost(3).handle(event => ({ summon: [[117041, !!event.talent]] })),
            skill('云颗珊珊月中落').description('{dealDmg}，生成【sts117043】。')
                .src('https://patchwiki.biligame.com/images/ys/6/6e/34fahwmjls4qg1gnq2ew4v0mdxa2hqg.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/09/24/258999284/f364530033902093e271b5b3b26c0018_6031597060341810921.png')
                .burst(2).damage(1).cost(4).handle(() => ({ status: 117043 }))
        ),

    1705: () => hero(51).name('白术').since('v4.2.0').offline('v2').maxHp(11).maxHp(10, 'v5.7.0', 'v2').liyue().dendro().catalyst()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/11/04/258999284/0251f3d9b514e6971ccb10284a9340a9_5804585615005847738.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/80f126aa0347192046fdb7ff1d8304bf.png')
        .normalSkill('金匮针解')
        .skills(
            skill('太素诊要').description('{dealDmg}，召唤【smn117051】。')
                .src('https://patchwiki.biligame.com/images/ys/5/54/7wvszy5h117tqsmaz7xs3bejqswdhvb.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/11/04/258999284/9b90e33f91378f8e5870959f184d5d44_8164440439409077402.png')
                .elemental().damage(1).cost(3).handle(() => ({ summon: 117051 })),
            skill('愈气全形论').description('生成【sts117052】和【sts117053】。')
                .src('https://patchwiki.biligame.com/images/ys/b/b9/6hkbfzw7gp37q857d9cz779lqrctziz.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/11/04/258999284/1cd096e52394a3e30c8617e8025e23f4_7844475516100755523.png')
                .burst(2).cost(4).handle(() => ({ status: [117052, 117053] }))
        ),

    1706: () => hero(284).name('艾尔海森').since('v4.3.0').offline('v5').sumeru().dendro().sword()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/05/258999284/2b1b835110bfe23777d9e9a19a010c4b_6565453178979267276.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/987050c315dd16f26cfd23acc48c9114.png')
        .normalSkill('溯因反绎法')
        .skills(
            skill('共相·理式摹写').description('{dealDmg}，本角色附属【sts117061】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/02a567f5717fcd6351cb861142722369.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/05/258999284/66d0bbacd89e3b8c5ffe2ffb8bd88fb8_8269978882036661533.png')
                .elemental().damage(2).cost(3).handle(() => ({ status: 117061 })),
            skill('殊境·显象缚结').description('{dealDmg}。消耗【sts117061】，此伤害提升所消耗【sts117061】的持续回合值。如果消耗【sts117061】的持续回合为0/1/2，则为角色附属持续回合为3/2/1的【sts117061】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/7d8db8835772773ef227796ba9955c31.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/05/258999284/3e3c04e07682dde6272b8569f39e7359_862983076929139931.png')
                .burst(2).damage(4).cost(3).handle(event => {
                    const { hero: { heroStatus }, talent } = event;
                    const sts117061 = heroStatus.get(117061);
                    const rcnt = sts117061?.roundCnt ?? 0;
                    return {
                        status: isCdt(!sts117061, [[117061, 3]]),
                        addDmgCdt: rcnt,
                        exec: () => { sts117061 && (sts117061.roundCnt = 3 - (!!talent ? 0 : rcnt)) }
                    }
                })
        ),

    1707: () => hero(336).name('绮良良').since('v4.5.0').offline('v3').inazuma().dendro().sword()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/650f884967057168a0b9b4025a032c11_2097188456727270580.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/5a8903dcc480dd442f17404bd3630d93.png')
        .normalSkill('箱纸切削术')
        .skills(
            skill('呜喵町飞足').description('生成【sts117071】和2层【sts117072】。')
                .description('生成【sts117071】和【sts117072】。', 'v6.6.0')
                .src('https://patchwiki.biligame.com/images/ys/e/e6/t5pihmh5sg8ccu6nm7stvb71maxxz9x.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/02/28/258999284/f19df62c04e80071c2278ae5ef2f21ff_8786745388682460864.png')
                .elemental().cost(3).handle(() => ({ status: [117071, [117072, 2]] })),
            skill('秘法·惊喜特派').description('{dealDmg}，在敌方场上生成【sts117073】。')
                .src('https://patchwiki.biligame.com/images/ys/9/9a/dbkhj9brr5xbkjgx56nabv1dgk7gxio.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/02/28/258999284/562bc0909575afbc29f1971ae2c4b24d_5181008040290623097.png')
                .burst(2).damage(4).cost(3).handle(() => ({ statusOppo: 117073 }))
        ),

    1708: () => hero(367).name('卡维').since('v4.7.0').offline('v5').maxHp(12).maxHp(10, 'v6.0.0', 'v5').sumeru().dendro().sword()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/2879f08ce85d5ab6c5b69e8e729923e5_5879182844975848941.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/b7673cdfbbc24627cabf32bb1a3efe0c.png')
        .normalSkill('旋规设矩')
        .skills(
            skill('画则巧施').description('{dealDmg}，生成【sts117082】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/1ae339d4c664e477455b738f1bbb52ed.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/c16266bb9d15e3d2f72b5c9928d8c3da_4617658453359064497.png')
                .elemental().damage(2).cost(3).handle(() => ({ status: 117082 })),
            skill('繁绘隅穹').description('{dealDmg}，本角色附属【sts117081】，生成2层【sts117082】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/203718fd9317e4c089e8ae572c04e40e.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/40b352ac9244264e9eecf3413512fae2_1420990360545160672.png')
                .burst(2).damage(3).cost(3).handle(() => ({ status: [117081, [117082, 2]] }))
        ),

    1709: () => hero(455).name('基尼奇').since('v5.4.0').natlan().dendro().claymore()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/02/11/258999284/4656f4ff645d719e6621821c16038822_3079189442707648158.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u8c1lh/afdcc3827593f09ace6932ea92516f9d.png')
        .normalSkill('夜阳斗技')
        .skills(
            skill('悬猎·游骋高狩').description('选一个我方角色，自身附属【sts117091】并进入【sts117092】。{dealDmg}，然后与所选角色交换位置。')
                .src('https://patchwiki.biligame.com/images/ys/a/a2/08equlc0irtfiur6id02qiwromqwpl5.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/02/11/258999284/cccdba35b77374e5ef8c19c7d429f985_1146383664533306901.png')
                .elemental().damage(1).damage(2, 'v5.8.0').cost(3).canSelectHero(1).handle(event => {
                    const { cmds, hidx, selectHeros: [selectHero] } = event;
                    cmds.exchangePos(hidx, selectHero);
                    return { statusPre: [117092, 117091] }
                }),
            skill('向伟大圣龙致意').description('{dealDmg}，召唤【smn117093】。')
                .src('https://patchwiki.biligame.com/images/ys/1/1d/n9v0lfr4q0xiampd0miscmsqnfloqjt.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/02/11/258999284/1a120150229bd26a62ef3ce3dae3b478_6999667122640021034.png')
                .burst(2).damage(1).cost(3).handle(() => ({ summon: 117093 })),
        ),

    1710: () => hero(462).name('艾梅莉埃').since('v5.5.0').fontaine(HERO_TAG.ArkhePneuma).dendro().polearm()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/641497fd6142bac67bd7839cd2564160_7223090451532824757.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/67e335b0/d1597e7c081ce3e732b1c5fb552b7780.png')
        .normalSkill('逐影枪术·改')
        .skills(
            skill('撷萃调香').description('召唤【smn117101】。')
                .src('https://patchwiki.biligame.com/images/ys/b/b9/nefvl0fgzk3rb4v6ztu5sonr7mnmg3g.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/56c8c6c62ed792d56ccbbeaaf9aa9779_3263971776553896947.png')
                .elemental().cost(3).handle(({ summons }) => ({ summon: 117101 + +summons.has(117102) })),
            skill('香氛演绎').description('{dealDmg}。召唤【smn117103】。')
                .src('https://patchwiki.biligame.com/images/ys/7/70/527jlc73ttpp3baabc3pxlllk33rg7r.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/1e918eff70dc3167325c4bee79c84959_6163012173343249974.png')
                .burst(2).damage(1).cost(3).handle(() => ({ summon: 117103 })),
            skill('余薰').description('【我方〖smn115〗入场时：】下次双方角色使用技能后，触发一次【smn115】的回合结束效果。（每回合2次）')
                .src('https://patchwiki.biligame.com/images/ys/4/41/kobtwvnjjwrr6nnrlppc8ht5h0y8jpw.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/03/22/258999284/ed280b75ea2169c2f53ed0ccc851ac63_6394994445214265959.png')
                .passive().handle(event => {
                    const { skill: { useCntPerRound } } = event;
                    if (useCntPerRound > 1) return;
                    return { triggers: ['Burning-oppo'], isNotAddTask: true, status: 117104 }
                })
        ),

    1711: () => hero(585).name('菈乌玛').since('v6.6.0').maxHp(11).nodkrai().dendro().catalyst()
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a0cf9b1/d8823a6542afeb714b7fe8428eac9844.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a0cf9ce/0b6a227d1cd22fbf28cc2130e6f91a39.png')
        .normalSkill('林麓旅踏')
        .skills(
            skill('圣言述咏·终宵永眠').description('{dealDmg}，生成【sts117111】。如果我方手牌中存在附着有【sts202】的卡牌，则移除随机1张牌的1层【sts202】效果并改为生成可造成2点伤害的【sts117111】。')
                .src('https://patchwiki.biligame.com/images/ys/1/12/n635il0omsf56upu1i60ofcudsn53ad.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/05/16/258999284/1eccfe943094c183b4e724854ceaeae5_6816940859587505487.png')
                .elemental().damage(1).cost(3).handle(event => {
                    const { cmds, hcards } = event;
                    const isTriggered = hcards.some(c => c.hasAttachment(202));
                    if (isTriggered) cmds.consumeUseCnt({ attachment: 202, cnt: 1 });
                    return { status: [[117111, +isTriggered]] }
                }),
            skill('圣言述咏·众心为月').description('赋予我方随机3张[当前元素骰费用]不为0的手牌【sts202】。生成3层【sts117112】。')
                .src('https://patchwiki.biligame.com/images/ys/c/c5/fdo3e18nk7bh91psh6u20emgq1fmyl0.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/05/16/258999284/c53fe15bb127aa0cb00236229084859e_3161454958607412753.png')
                .burst(2).cost(3).handle(event => {
                    event.cmds.getStatus(202, { cnt: 3 });
                    return { status: [[117112, 3]] }
                }),
            skill('月兆祝赐·千籁恩宠').description('本局游戏中，敌方受到‹2›‹7›【绽放反应】时，改为[月绽放]反应。；【敌方受到[月绽放]反应时：】使我方牌组中随机1张卡牌附着【sts202】。')
                .src('https://patchwiki.biligame.com/images/ys/9/96/kzsn28wppvosjsn0eux1bbxo624htmr.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/05/16/258999284/00a2c7331294e148221eca1951ed7d74_5666618999732431465.png')
                .passive().handle(event => {
                    const { trigger, playerInfo, cmds } = event;
                    if (trigger == 'game-start') {
                        playerInfo.isLunarBloom = true;
                        return { triggers: trigger, isNotAddTask: true }
                    }
                    cmds.getStatus(202, { cnt: 1, mode: CMD_MODE.RandomPileCard });
                    return { triggers: 'LunarBloom-oppo' }
                })
        ),

    1712: () => hero(596).name('奈芙尔').since('v6.7.0').sumeru().nodkrai().dendro().catalyst()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/06/29/258999284/8295f862fe3ff8ffb4a4a4f7a4d462fe_3641846394689552230.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a4458de/0d55076caed50cc3de8a6d473bbdd178.png')
        .normalSkill('游虵吐信')
        .skills(
            skill('弈术·千夜一舞').description('{dealDmg}，自身附属1层【sts210】，我方下次行动前，赋予手牌中至多3张[当前元素骰费用]最高的【crd117121】【sts202】。')
                .src('https://patchwiki.biligame.com/images/ys/a/a1/754xles21dd4gre3415i2qjulcwexj8.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/06/30/258999284/5c0145aa8b5b99d0d9347d6b08ab8715_6687598567417880295.png')
                .elemental().damage(1).cost(3).handle(() => ({ status: [210, 117122] })),
            skill('圣约·真眸幻戏').description('{dealDmg}，手牌中每有1张【crd117121】，伤害+1。（至多+2）')
                .src('https://patchwiki.biligame.com/images/ys/b/bb/6wy0sdsst4pxyhp7i3cd29m2cns7njp.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/06/30/258999284/75575aa88e06c91a78964eafccce7926_6013378171012659380.png')
                .burst(2).damage(4).cost(3).handle(event => ({
                    addDmgCdt: Math.min(2, event.hcards.filter(c => c.id == 117121).length)
                })),
            skill('月兆祝赐·廊下暮影').description('本局游戏中，敌方受到‹2›‹7›【绽放反应】时，改为[月绽放]反应。；【我方手牌中〖crd117121〗少于3张，敌方受到[月绽放]反应时：】生成手牌【crd117121】。（每回合2次）')
                .src('https://patchwiki.biligame.com/images/ys/8/84/kzsn28wppvosjsn0eux1bbxo624htmr.png',
                    'src="https://act-upload.mihoyo.com/wiki-user-upload/2026/06/30/258999284/d08d78adb184ff1d7255ae7e4add4008_457691755983761341.png"')
                .passive().perCnt(2).handle(event => {
                    const { trigger, playerInfo, cmds, hcards, skill } = event;
                    if (trigger == 'game-start') {
                        playerInfo.isLunarBloom = true;
                        return { triggers: trigger, isNotAddTask: true }
                    }
                    if (hcards.filter(c => c.id == 117121).length >= 3 || skill.perCnt <= 0) return;
                    cmds.getCard(1, { card: 117121 });
                    return { triggers: 'LunarBloom-oppo', exec: () => skill.minusPerCnt() }
                })
        ),

    2101: () => hero(52).name('愚人众·冰萤术士').since('v3.7.0').offline('v3').fatui().cryo()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/549d1869ad1f7d1d27fb5c733a239373_8053361497142459397.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/22a03af7f319a9d1583bc8d33781c241.png')
        .normalSkill(skill => skill('冰萤棱锥').catalyst().handle(event => {
            if (event.summons.has(121011)) return { summon: [[121011, 1]] }
        }))
        .skills(
            skill('虚雾摇唤').description('{dealDmg}，召唤【smn121011】。')
                .src('https://patchwiki.biligame.com/images/ys/6/63/ba46nzqmjmyf97k0w9u5f70ll5b6xwh.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/a2577774e5f89006d35488e99dc15531_1749914171755434787.png')
                .elemental().damage(1).cost(3).handle(() => ({ summon: 121011 })),
            skill('冰枝白花').description('{dealDmg}，本角色[附着冰元素]，生成【sts121012】。')
                .src('https://patchwiki.biligame.com/images/ys/5/54/1wmf5ct2ccet6bltjvkqs03jusibbrs.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/1368416ac693a1e50e703e92d93d2043_1088350178906732314.png')
                .burst(3).damage(5).cost(3).handle(event => ({ isAttach: true, status: [[121012, event.summons.getUseCnt(121011)]] }))
        ),

    2102: () => hero(277).name('「女士」').since('v4.3.0').offline('v5').fatui().cryo()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/20/258999284/f5904898779c5de0fd9cf2f207f5d2f8_1917054016449064269.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/b433655430a3f8d58e2e9f73b83567a3.png')
        .normalSkill(skill => skill('霜锋霰舞').catalyst())
        .skills(
            skill('凛冽之刺').description('{dealDmg}，目标角色附属【sts121022】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/887fc71fd182117241270c692d12a2de.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/20/258999284/fcd147fbb1603eebf7574496af8424df_6173017475342647286.png')
                .elemental().damage(2).cost(3).handle(() => ({ statusOppo: 121022 })),
            skill('红莲冰茧').description('{dealDmg}，治疗本角色2点。移除【sts121021】，本角色永久转换为[「焚尽的炽炎魔女」]形态。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/d6cc71f74d274ae4cf0255b403cfb4da.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/20/258999284/ed3c25462958e78b9156b668a319bc7a_1717048070002778416.png')
                .burst(2).damage(4).cost(3).handle(() => ({ heal: 2 })),
            skill('邪眼之威').description('战斗开始时，初始附属【sts121021】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/ed9acfc03544bd410106bc9bd50f3c49.png')
                .passive().handle(() => ({ triggers: 'game-start', status: 121021 }))
        ),

    2103: () => hero(321).name('无相之冰').since('v4.4.0').maxHp(8).monster().cryo()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/27/258999284/452f63cf4e88b83a99bb781e8ae34122_3507980204838910528.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/3d51fdddc0b7e8ffdb4284b4320028d6.png')
        .normalSkill(skill => skill('冰锥迸射').catalyst())
        .skills(
            skill('圆舞冰环').description('{dealDmg}，本角色附属【sts121031】。')
                .src('https://patchwiki.biligame.com/images/ys/9/9d/ff2hpksrbxpfe1wl6iyzcmw44521jmy.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/01/27/258999284/67efe676784e835017414a7d5e0d4355_8823792902089803501.png')
                .elemental().damage(3).cost(3).handle(() => ({ status: 121031 })),
            skill('冰棱轰坠').description('{dealDmg}，对所有敌方后台角色造成1点[穿透伤害]，召唤【smn121033】。')
                .src('https://patchwiki.biligame.com/images/ys/7/70/2cn3ntlfdulqls3gpsmmm54w8hxk97t.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/01/27/258999284/6f1d186efcaa3d682cbea2a1009fddfa_3844365324429029242.png')
                .burst(2).damage(2).cost(3).handle(() => ({ pdmg: 1, summon: 121033 })),
            skill('冰晶核心').description('战斗开始时，初始附属【sts121034】。')
                .src('https://patchwiki.biligame.com/images/ys/f/fd/mgyby1c37lbykdol0uuyzduyugfmb0f.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/01/27/258999284/5e08c69f4911a028c4a559c1de33a4d9_7840872634290634295.png')
                .passive().handle(() => ({ triggers: 'game-start', status: 121034 }))
        ),

    2104: () => hero(397).name('愚人众·霜役人').since('v4.8.0').maxHp(11).maxHp(10, 'v5.8.0').fatui().cryo()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/a7baaff1ecc4dcda963698919ef2cae4_3934264341680499887.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/16b46893b0a27f52004e9377cd62c623.png')
        .normalSkill('迅捷剑锋')
        .skills(
            skill('霜刃截击').description('{dealDmg}。')
                .src('https://patchwiki.biligame.com/images/ys/3/3d/9ey3xozz1ho95mjplt7r9exqqh1iqbc.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/58d0c62ef0d8d47f00c04f4dea077279_4513441128219896668.png')
                .elemental().damage(3).cost(3),
            skill('掠袭之刺').description('{dealDmg}，本角色附属【sts121042】。')
                .src('https://patchwiki.biligame.com/images/ys/a/ad/j8mjqzvynh98w3e5qkkxe3li00i0tv5.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/91aaf5308bc072b31b6624af8f2ad1f0_601312319464014295.png')
                .burst(2).damage(5).damage(4, 'v5.8.0').cost(3).handle(() => ({ status: 121042 })),
            skill('血契掠影').description('【本角色使用技能后：】对敌方出战角色附属[可用次数]为（本技能最终伤害值-2）的【sts122】。（最多5层）')
                .src('https://patchwiki.biligame.com/images/ys/8/82/izm590u04twm2v4y5md823l6fqeevof.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/07/07/258999284/78e32bb625cf50b2f92487f8577bff6b_4076485311764645060.png')
                .passive().handle(event => {
                    const { source, allDmg, talent, eheros } = event;
                    if (source != 2104) return;
                    let fdmg = Math.min(5, Math.max(0, allDmg - 2));
                    if (fdmg <= 0) return;
                    if (talent) {
                        const ocnt = eheros.getFront().heroStatus.getUseCnt(122) ?? 0;
                        const fcnt = (ocnt + fdmg) * 2;
                        fdmg = fcnt - ocnt;
                    }
                    return { triggers: 'dmg-after', statusOppo: [[122, fdmg]] }
                })
        ),

    2105: () => hero(597).name('灵觉隐修的迷者').since('v6.7.0').monster().cryo()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/06/30/258999284/168bc405794b4a3cf12fae396eb304c2_964255648827242957.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a4458de/8d17b3e81294df183d38a13f2a39cd04.png')
        .normalSkill(skill => skill('灵觉·寒星').catalyst())
        .skills(
            skill('千变的浮彩').description('{dealDmg}，将1张【crd121051】加入牌库中第3张的位置。如果是本局游戏前4次使用此技能，则从3个随机的【crd121051】强化效果中[挑选]1个。')
                .description('{dealDmg}，将1张【crd121051】加入牌库中第3张的位置，并从3个随机的【crd121051】强化效果中[挑选]1个。', 'v7.0.0')
                .src('https://patchwiki.biligame.com/images/ys/f/f7/i1xf375s18l963gfxec3ed1smcxp4gm.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/07/01/258999284/b3eb536691e073bbc3b8560ca73a8bae_5246266185115704290.png')
                .explain(...Array.from({ length: 6 }, (_, i) => `botcrd${121054 + i}`))
                .elemental().damage(1).cost(3).handle((event, ver) => {
                    const { cmds, skill: { useCnt } } = event;
                    cmds.addCard(1, 121051, { addTo: 3 });
                    if (ver.lt('v7.0.0') || useCnt < 4) cmds.pickCard(3, CMD_MODE.UseCard, { card: [121054, 121055, 121056, 121057, 121058, 121059] });
                }),
            skill('沍寒的图绘').description('{dealDmg}，将1张【crd121051】加入手牌。')
                .src('https://patchwiki.biligame.com/images/ys/1/12/0az2hhxsih3rexwj9zq3sv0gzamu00o.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/07/01/258999284/8382ebc71905cd9d25f3a4b662d15554_1146169771526707496.png')
                .burst(2).damage(4).cost(3).handle(({ cmds }) => cmds.getCard(1, { card: 121051 }).res),
            skill('斑斓的绚影').description('战斗开始时，生成3张【crd121051】，均匀放入牌库。')
                .src('https://patchwiki.biligame.com/images/ys/6/69/dnnm9n32vc3h8n7y7hp3tonqclqt4gi.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/07/01/258999284/ad74001658357adae861a81fd9e1dd9f_7492149391443402081.png')
                .passive().handle(({ cmds }) => (cmds.addCard(3, 121051, { isRandom: false }), { triggers: 'game-start' })),
        ),

    2201: () => hero(53).name('纯水精灵·洛蒂娅').offline('v1').maxHp(11).maxHp(10, 'v6.0.0', 'v1').monster().hydro()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/322de5ae9b660a9bf16eb96908949f20_6864460867288429831.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/aead2d2ae3013f2a1de52e4c77dcffa2.png')
        .normalSkill(skill => skill('翻涌').catalyst())
        .skills(
            skill('纯水幻造').description('随机召唤1种【纯水幻形】。（优先生成不同的类型）', 'v4.3.0', 'vlatest')
                .description('随机召唤1种【纯水幻形】。（优先生成不同的类型，召唤区最多同时存在两种【纯水幻形】）', 'v6.0.0', 'v1')
                .src('https://patchwiki.biligame.com/images/ys/9/94/fh1ril80gsejz0l84u6siiq6lz6tlkr.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/3e2457b116526a30a834120f8c438ca6_2477510128488129478.png')
                .elemental().cost(3).explain('smn122011', 'smn122012', 'smn122013').handle((event, ver) => ({
                    exec: () => {
                        const { summons, cmds, random } = event;
                        const opools = [122011, 122012, 122013];
                        const pools = opools.filter(smnid => !summons.has(smnid));
                        // 场上已有两个纯水幻形
                        if ((ver.range('v4.3.0', 'v6.0.0') || ver.isOffline) && pools.length == 1) {
                            pools.length = 0;
                            pools.push(...opools.filter(smnid => summons.has(smnid)));
                        }
                        cmds.getSummon(random(!ver.range('v4.3.0', 'v6.0.0') && !ver.isOffline && pools.length == 0 ? opools : pools));
                    }
                })),
            skill('林野百态').description('随机召唤2种【纯水幻形】。（优先生成不同的类型）', 'v4.3.0', 'vlatest')
                .description('随机召唤2种【纯水幻形】。（优先生成不同的类型，召唤区最多同时存在两种【纯水幻形】）', 'v6.0.0', 'v1')
                .src('https://patchwiki.biligame.com/images/ys/c/c6/bci7cin5911l7uqva01dft0ak44a1jo.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/6924bae6c836d2b494b5a172da6cfd70_4019717338422727435.png')
                .elemental().cost(5).explain('smn122011', 'smn122012', 'smn122013').handle((event, ver) => ({
                    exec: () => {
                        const { summons, cmds, random } = event;
                        const opools = [122011, 122012, 122013];
                        const pools = opools.filter(smnid => !summons.has(smnid)); // 不存在场上的纯水幻形id池
                        if (pools.length == 0) return; // 场上已有三个纯水幻形
                        let summonId1 = -1;
                        if (pools.length == 1) { // 场上已有两个纯水幻形
                            if (ver.range('v4.3.0', 'v6.0.0') || ver.isOffline) return cmds.getSummon(opools.filter(smnid => summons.has(smnid)));
                            [summonId1] = pools;
                        }
                        if (pools.length == 2) { // 场上只有一个纯水幻形
                            if (!ver.range('v4.3.0', 'v6.0.0') && !ver.isOffline) return cmds.getSummon(pools);
                            summonId1 = opools.find(smnid => !pools.includes(smnid))!;
                        }
                        if (pools.length == 3 || (!ver.range('v4.3.0', 'v6.0.0') && !ver.isOffline && pools.length == 0)) {
                            [summonId1] = random(pools, 2);
                            pools.splice(pools.indexOf(summonId1), 1);
                        }
                        const [summonId2] = random(pools);
                        cmds.getSummon([summonId1, summonId2]);
                    }
                })),
            skill('潮涌与激流').description('{dealDmg}\\；我方每有1个召唤物，再使此伤害+1。')
                .description('{dealDmg}\\；我方每有1个召唤物，再使此伤害+2。', 'v4.2.0')
                .src('https://patchwiki.biligame.com/images/ys/3/3b/8nz5w00ylo8dxpa8gt93f4d6ldjs5d2.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/37dedea23dfa78e8fb4e356bb4a4bed4_1738280724029210097.png')
                .burst(3).damage(4).damage(2, 'v4.2.0').cost(3).handle((event, ver) => {
                    const { talent, summons } = event;
                    return {
                        addDmgCdt: summons.length * (ver.lt('v4.2.0') && !ver.isOffline ? 2 : 1),
                        exec: () => talent && summons.forEach(smn => smn.addUseCnt(true)),
                    }
                })
        ),

    2202: () => hero(54).name('愚人众·藏镜仕女').offline('v3').fatui().hydro()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/3fc3ca86fcfc5333343aed2bb93f972c_2058660383709712628.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/31cf07745466716c6ecddaa137aaf642.png')
        .normalSkill(skill => skill('水弹').catalyst())
        .skills(
            skill('潋波绽破').description('{dealDmg}，目标角色附属【sts122021】。')
                .src('https://patchwiki.biligame.com/images/ys/b/bb/ejgc07c2acyw7emun013j336cvmksvt.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/72eb60be8d1a88f12671264e29101ad4_5912821621104766081.png')
                .elemental().damage(3, 'v3.7.0', 'vlatest').damage(2, 'v5.3.0').cost(3)
                .handle(event => ({ statusOppo: [[122021, !!event.talent]] })),
            skill('粼镜折光').description('{dealDmg}。')
                .src('https://patchwiki.biligame.com/images/ys/8/80/1dsnenenx6cm0ojaln742iwx60rzc1r.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/9bd9b0f4cad85c234146ef15518ee57e_5116572838966914686.png')
                .burst(2).damage(5).cost(3)
        ),

    2203: () => hero(350).name('深渊使徒·激流').since('v4.6.0').offline('v5').maxHp(6).monster().hydro()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/8e4f28eaf527a26d7b014eed8ee0f966_202629246380655977.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/2fe9a301115a32a2006fa0b075760551.png')
        .normalSkill('波刃锋斩')
        .skills(
            skill('洄涡锋刃').description('{dealDmg}，然后[准备技能]：【rsk22035】。')
                .src('https://patchwiki.biligame.com/images/ys/2/24/t9ua2iv40wm0f3yig6vxig7onh3up3n.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/84c980b8b25210d2cd1bd9d2377cd932_6861846186263087638.png')
                .elemental().damage(1).damage(2, 'v5.3.0').cost(3).handle(() => ({ status: 122032 })),
            skill('激流强震').description('{dealDmg}，在对方场上生成【sts122033】。')
                .src('https://patchwiki.biligame.com/images/ys/d/d8/oiwyudqa0jod9q7e41b6gsk3ok9g4b8.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/190ea01a320f9023eee1656e09528bb2_8501522101938982601.png')
                .burst(2).damage(3).cost(3).handle(() => ({ statusOppo: 122033 })),
            skill('水之新生').description('战斗开始时，初始附属【sts122031】。')
                .src('https://patchwiki.biligame.com/images/ys/b/bc/361y0pjxizeur4u3r6dolnbu9hdc12m.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/9783051b9763b8f81a40693a8581356b_6481810639931260223.png')
                .passive().handle(() => ({ triggers: 'game-start', status: 122031 }))
        ),

    2204: () => hero(368).name('吞星之鲸').since('v4.7.0').maxHp(6).maxHp(5, 'v6.4.0').monster().hydro().cosmicCalamity()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/17c1739ef970603be767fa88764fc44f_4845015785088476307.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/e29c46b79a53a6c428d46017eecb52c2.png')
        .normalSkill('碎涛旋跃')
        .skills(
            skill('迸落星雨').description('{dealDmg}，此角色每有3点【无尽食欲】提供的额外最大生命，此伤害+1（最多+3）。然后[舍弃]1张[当前元素骰费用]最高的手牌。')
                .description('{dealDmg}，此角色每有3点【无尽食欲】提供的额外最大生命，此伤害+1（最多+4）。然后[舍弃]1张原本元素骰费用最高的手牌。', 'v5.0.0')
                .description('{dealDmg}，此角色每有3点【无尽食欲】提供的额外最大生命，此伤害+1（最多+5）。然后[舍弃]1张原本元素骰费用最高的手牌。', 'v4.8.0')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/f5c0f89cf02925ec13e306d11a5f7bd8.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/942e3d28310f4395ee7e3f1580268db8_512199522496433076.png')
                .elemental().damage(1).cost(3).explain('sts122041').handle((event, ver) => {
                    const { hero: { heroStatus }, cmds, talent } = event;
                    cmds.discard({ mode: CMD_MODE.HighHandCard }).callback((c, cards) => {
                        if (talent?.perCnt) c.heal(cards![0].currDiceCost).callback(() => talent?.minusPerCnt());
                    });
                    return { addDmgCdt: Math.min(ver.lt('v4.8.0') ? 5 : ver.lt('v5.0.0') ? 4 : 3, Math.floor((heroStatus.getUseCnt(122042)) / 3)) }
                }),
            skill('横噬鲸吞').description('{dealDmg}，对敌方所有后台角色造成1点[穿透伤害]。召唤【smn122043】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/347f4286f0891f1b6937c9ac8cf5b1f7.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/4a25287ec5707c0cbcdfa997c1621224_1686936517736141335.png')
                .burst(2).damage(1).cost(3).handle(event => {
                    const { combatStatus } = event;
                    const sts122041 = combatStatus.get(122041);
                    if (!sts122041) return;
                    const { maxDice, maxDiceCnt } = sts122041.variables;
                    return { pdmg: 1, summon: [[122043, maxDice, maxDiceCnt]] }
                }),
            skill('无尽食欲').description('战斗开始时，生成【sts122041】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/a9e29da334dce66803ef9edb13b8e8d9.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/66b604a5c6cc6b3ca21c5bee7bee28a5_2353476581760344471.png')
                .passive().handle(() => ({ triggers: 'game-start', status: 122041 }))
        ),

    2205: () => hero(409).name('丘丘水行游侠').since('v5.0.0').offline('v4').maxHp(11).maxHp(10, 'v5.7.0', 'v4').hilichurl().hydro()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/08/27/258999284/79deea8fbb624269dc7a85fb22bbf649_2655043128470707650.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u9b0pg/17912c63d03adfefcb3cc1c262909ffb.png')
        .normalSkill('镰刀旋斩')
        .skills(
            skill('狂澜镰击').description('{dealDmg}。；如果有敌方角色附属有【sts106】或【sts122052】，则本角色获得1点[充能]。（每回合1次）')
                .src('https://patchwiki.biligame.com/images/ys/1/10/lnygbgud3vpwaeo78le24h55nsbz1ke.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/08/27/258999284/5bcf4aecbc53a844c2a25c980f2ab6ac_2541470900687128535.png')
                .elemental().damage(3).cost(3).perCnt(1).handle(event => {
                    const { eheros, eDmgedHero, skill, cmds } = event;
                    if (skill.perCnt <= 0) return;
                    if (eDmgedHero.attachElement[0] == ELEMENT_TYPE.Cryo || eheros.some(h => h.heroStatus.has(106, 122052))) {
                        cmds.getEnergy(1);
                        return { exec: () => skill.minusPerCnt() }
                    }
                }),
            skill('浮泡攻势').description('{dealDmg}，生成手牌【crd122051】。')
                .src('https://patchwiki.biligame.com/images/ys/7/78/4l236g81or3zb78ozzojs6dm67wjmev.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/08/27/258999284/1eef9550382f6987f37db0e387ed9ea5_1022099738869474504.png')
                .burst(2).damage(4).damage(3, 'v5.7.0').cost(3).handle(({ cmds }) => cmds.getCard(1, { card: 122051 }).res)
        ),

    2206: () => hero(523).name('水形幻人').since('v6.1.0').maxHp(11, 'v6.4.0').maxHp(12, 'v6.3.0').monster().hydro()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/10/21/258999284/0216f62a3d64b105cabc5ea80c4e3819_9208952187097720286.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/67c7f716/49f90b5353035a7edeaa050c7bcd2f0a.png')
        .normalSkill(skill => skill('涌浪').catalyst())
        .skills(
            skill('汛波').description('{dealDmg}，随机触发我方1个「召唤物」的「结束阶段」效果。如果自身生命值不低于2，则自身受到1点[穿透伤害]。')
                .src('https://patchwiki.biligame.com/images/ys/1/10/su0sccv2spovcnu82xt4chyy2dcmj4p.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/10/21/258999284/def43673b9ab24e997dc05bfaed0c41f_6460874372753487667.png')
                .elemental().damage(2).cost(3).handle(({ hero: { hp } }) => ({ pdmgSelf: isCdt(hp >= 2, 1) })),
            skill('洪啸').description('{dealDmg}，触发我方所有「召唤物」的「结束阶段」效果。')
                .src('https://patchwiki.biligame.com/images/ys/7/71/tqxncstxl5dxpclzngtam26ugro55zr.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/10/21/258999284/2f9df765e37a12df49709ea337f815a0_1921835653620442794.png')
                .burst(3).damage(4).cost(3),
            skill('分流').description('【自身生命值不低于3，我方〖smn122061〗以外的「召唤物」离场时：】自身受到2点[穿透伤害]，召唤1个独立的【smn122061】。（每回合1次）')
                .src('https://patchwiki.biligame.com/images/ys/6/67/3u45omq6usccdetx4567mxp1w90rzpg.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/10/21/258999284/04527aa814e29d5f801efff742695576_8625775376586066698.png')
                .passive().perCnt(1).handle(event => {
                    const { hero: { hp }, skill, source, summons } = event;
                    if (hp < 3 || skill.perCnt <= 0 || [122061, 122062, 122063, 122064].includes(source)) return;
                    let summon = 122061;
                    while (summons.has(summon)) ++summon;
                    return { triggers: 'summon-destroy', pdmgSelf: 2, summon, exec: () => skill.minusPerCnt() }
                }),
            skill().passive(true).handle(event => {
                const { trigger, cmds, summons } = event;
                if (summons.length == 0 || (trigger != 'after-skilltype2' && trigger != 'after-skilltype3')) return;
                cmds.summonTrigger({ isRandom: trigger == 'after-skilltype2', isAll: trigger == 'after-skilltype3' });
                return { triggers: trigger }
            }),
        ),

    2207: () => hero(546).name('圣骸角鳄').since('v6.3.0').maxHp(11).consecratedBeast().hydro()
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/67c7f6fc/49d8176cf43a866b88bed5709e6a80c5.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/67c7f716/5ea3cab5d35d44096106216727b4670e.png')
        .normalSkill('尖牙噬咬')
        .skills(
            skill('鳄齿锐波').description('{dealDmg}，将至多1张[当前元素骰费用]最高的手牌置入牌组底，生成手牌【crd124051】。')
                .src('https://patchwiki.biligame.com/images/ys/7/7d/jul1gbkikb5878hk9v2jfj81cuenk4y.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/02/11/258999284/c357668a3d1a749e4003f578687c54c7_8666737310344464188.png')
                .elemental().damage(3).cost(3).handle(({ cmds }) => cmds.putCard({ cnt: 1, mode: CMD_MODE.HighHandCard }).getCard(1, { card: 124051 }).res),
            skill('凶鳄狂浪').description('{dealDmg}，[舍弃]至多3张【crd124051】，每[舍弃]1张，治疗我方受伤最多的角色1点，并使其获得1点最大生命值。')
                .src('https://patchwiki.biligame.com/images/ys/9/95/2da3lnnji0bsybdstugpy3kvosxe97a.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/02/11/258999284/261dce21bdb6e5cc2e0161f88538979c_2126152053723761736.png')
                .burst(2).damage(4).cost(3).handle(event => {
                    const { hcards, cmds, heros } = event;
                    const cnt = Math.min(3, hcards.filter(c => c.id == 124051).length);
                    const hidxs = heros.getMaxHurtHidxs();
                    cmds.discard({ cnt, card: 124051 }).addMaxHp(cnt, hidxs).heal(cnt, { hidxs });
                }),
            skill('圣骸感应').description('我方打出或[舍弃]【crd124051】后，治疗我方受伤最多的角色1点。')
                .src('https://patchwiki.biligame.com/images/ys/b/b6/kwiamko28pwwcgtxksrp7i2n31u7j6n.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/02/11/258999284/b539b03ea17283551f0c25327826656a_224956877266432226.png')
                .passive().handle(event => {
                    const { cmds, hcard } = event;
                    if (hcard?.id != 124051) return;
                    return { triggers: ['card', 'discard'], exec: () => cmds.heal(1, { target: CMD_MODE.MaxHurt }) }
                })
        ),

    2208: () => hero(610).name('无相之水').since('v7.0.0').maxHp(8).monster().hydro()
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a7ba97d/76590248706396ae8a8bf50d1c5f5b9b.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a7ba981/55561420e1c18c08f59e637bfa30366b.png')
        .normalSkill('水珠漫射').catalyst()
        .skills(
            skill('涌动洪流').description('{dealDmg}，然后[准备技能]：【rsk22085】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a7ba982/5f5dfb69c657eb20c1e63671c2049db2.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/08/12/258999284/1837a123d911b18b45a097b8763faf12_985798468721912737.png')
                .elemental().damage(2).cost(3).handle(() => ({ status: 122083 })),
            skill('危祸之潮').description('{dealDmg}，召唤【smn122082】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a7ba982/790204089e0715ab315a95bf3b4b72ce.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/08/12/258999284/2085faec47485bb58f8966d999e85555_3306062230008048081.png')
                .burst(2).damage(3).cost(3).handle(() => ({ summon: 122082 })),
            skill('水晶核心').description('战斗开始时，初始附属【sts122081】。如果场上存在【smn122082】，消耗【sts122081】时重新附属【sts122081】，并使【smn122082】可用次数-1。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a7ba982/23cb4afc553bd958c2ebe591937bcafd.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/08/12/258999284/330bc47b6fcc1029ddad4b5d00d49de9_6040933332232178010.png')
                .passive().handle(() => ({ triggers: 'game-start', status: 122081 }))
        ),

    2301: () => hero(55).name('愚人众·火之债务处理人').offline('v2').maxHp(11).maxHp(9, 'v6.4.0', 'v2').maxHp(10, 'v4.3.0').fatui().pyro()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/9f134f05bb71f0ee1afb33785cf945e9_8487118119361104507.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/de42691212adcb46a66595c833bd3598.png')
        .normalSkill('突刺')
        .skills(
            skill('伺机而动').description('{dealDmg}，本角色附属【sts123011】。')
                .src('https://patchwiki.biligame.com/images/ys/3/36/rr6eiuoeleum3em795e7r1x687ielwb.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/3903202fe02b486f479ba7f8d32d8658_8665610180849380821.png')
                .elemental().damage(1).cost(3).handle(event => ({ status: [[123011, !!event.talent]] })),
            skill('焚毁之锋').description('{dealDmg}。')
                .src('https://patchwiki.biligame.com/images/ys/5/5a/lz90owtayb7iw587z7ve8nfdfy8eysp.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/7cef125734bc7fb32e80c64c06e5f755_2159532089128773899.png')
                .burst(2).damage(5).cost(3),
            skill('潜行大师').description('战斗开始时，初始附属【sts123011】。')
                .src('https://patchwiki.biligame.com/images/ys/7/7c/13bz5tmyohu7u0xeu56llgv6lp81vlv.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/6c9ca6c9b2ecc89b7f6c4d5b6004afea_7794139484811179967.png')
                .passive().handle(() => ({ triggers: 'game-start', status: 123011 }))
        ),

    2302: () => hero(56).name('深渊咏者·渊火').since('v3.7.0').offline('v1').maxHp(6).monster().pyro()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/1e2c28dfe8d5f14a70af6219a888432a_956783985247152270.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/d7d09bef17eaf8c40fc6307bd0458deb.png')
        .normalSkill(skill => skill('拯救之焰').catalyst())
        .skills(
            skill('炽烈箴言').description('{dealDmg}。')
                .src('https://patchwiki.biligame.com/images/ys/b/bd/npp1xbnlyr7e4jn8mznv55dnm3wowxz.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/3090acc4a927cba996b6356f99db87d9_8220742127501145178.png')
                .elemental().damage(3).cost(3),
            skill('天陨预兆').description('{dealDmg}，召唤【smn123021】。')
                .src('https://patchwiki.biligame.com/images/ys/d/d3/7igqw47k9eg48907jvj0xqumreiav0v.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/dfa378fb6c635d91b99fcc65edcb0546_1724051858233871114.png')
                .burst(2).damage(3).cost(4).handle(() => ({ summon: 123021 })),
            skill('火之新生').description('战斗开始时，初始附属【sts123022】。')
                .src('https://patchwiki.biligame.com/images/ys/f/fa/8adfhj3wss2apzgmrqqg3zz3cbi92tf.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/24722a3923aa2362a5ecdaa248a3f37b_100670191008092035.png')
                .passive().handle(() => ({ triggers: 'game-start', status: 123022 }))
        ),

    2303: () => hero(285).name('镀金旅团·炽沙叙事人').since('v4.3.0').offline('v4').eremite().pyro()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/12/258999284/ccc5db5ede1a2303cc018e18995fbab1_2557032699772032384.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/f9bf42e94783ffb86a7dcbbb9c3e38b8.png')
        .normalSkill(skill => skill('烧蚀之光').catalyst())
        .skills(
            skill('炎晶迸击').description('{dealDmg}，生成1层【sts123032】。').description('{dealDmg}。', 'v5.1.0')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_skill_icon_u033pf/714623e3c2775d4e7cc1c78573e5443e.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/12/258999284/95c606e65f456edfec8a28c18f17f6cc_4264699545618649047.png')
                .elemental().damage(3).cost(3).handle((_, ver) => ({ status: isCdt(ver.gte('v5.1.0') || ver.isOffline, 123032) })),
            skill('厄灵苏醒·炎之魔蝎').description('{dealDmg}。整场牌局限制1次，将1张【crd123031】加入我方手牌。')
                .description('{dealDmg}，召唤【smn123031】。', 'v5.1.0')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_skill_icon_u033pf/637396968147be2805479aebcbe5b825.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/12/258999284/84274abeb2c38f6f46c94dd2953323db_4939077374255699145.png')
                .burst(2).damage(3).damage(2, 'v5.1.0').cost(3).handle((event, ver) => {
                    const { talent, summons, skill: { useCnt }, cmds } = event;
                    if (ver.lt('v5.1.0') && !ver.isOffline) {
                        return {
                            summon: [[123031, !!talent]],
                            status: isCdt(!summons.has(123031), [[123033, talent ? 2 : 1]]),
                        }
                    }
                    if (useCnt == 0) cmds.getCard(1, { card: 123031 });
                }),
            skill('厄灵之能').description('【此角色受到伤害后：】如果此角色生命值不多于7，则获得1点[充能]。（每回合1次）')
                .description('【此角色受到伤害后：】如果此角色生命值不多于7，则获得1点[充能]。（整场牌局限制1次）', 'v5.1.0')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_skill_icon_u033pf/9262db8e7ec7952af306117cb67d668d.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/12/258999284/b9854a003c9d7e5b14bed92132391e9e_754640348498205527.png')
                .passive().handle((event, ver) => {
                    const { hero: { hp, hidx }, skill: { useCnt, useCntPerRound }, getdmg, cmds } = event;
                    if (hp - getdmg[hidx] > 7) return;
                    if (ver.lt('v5.1.0') && useCnt || ver.gte('v5.1.0') && useCntPerRound) return;
                    cmds.getEnergy(1, { hidxs: hidx });
                    return { triggers: 'getdmg-after' }
                })
        ),

    2304: () => hero(351).name('铁甲熔火帝皇').since('v4.6.0').maxHp(5).maxHp(6, 'v5.4.0').monster().pyro()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/e96a9a84bdc0f1d2171010770f0605f0_3000155239481283018.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/713d2c89ff5f8e8e8b7da465857dc70f.png')
        .normalSkill('重钳碎击')
        .skills(
            skill('烈焰燃绽').description('{dealDmg}\\；如果本角色附属有至少7层【sts123041】，则此伤害+1。；然后，本角色附属2层【sts123041】。')
                .src('https://patchwiki.biligame.com/images/ys/e/ee/pkoq2y1juntwzekemn1cu1fiv9h5ed6.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/b73f1ffc4ba14fa027c3e36104bf7119_3142073596996390484.png')
                .elemental().damage(1).cost(3).handle(event => {
                    const { hero: { heroStatus } } = event;
                    const sts123041Cnt = heroStatus.getUseCnt(123041);
                    return { addDmgCdt: isCdt(sts123041Cnt >= 7, 1), status: [[123041, 2]] }
                }),
            skill('战阵爆轰').description('本角色[准备技能]：【rsk23046】。')
                .src('https://patchwiki.biligame.com/images/ys/1/13/i71orby9fhck49mknktqyvzdy8lgzse.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/5e576be9db73eed2272d0a78bad44763_3474057319865960269.png')
                .burst(2).cost(3).handle(() => ({ status: 123043 })),
            skill('帝王甲胄').description('战斗开始时：初始附属5层【sts123041】。；【我方执行任意行动后：】如果我方场上存在【sts123041】以外的[护盾]状态或[护盾]出战状态，则将其全部移除\\；每移除1个，就使角色附属2层【sts123041】。')
                .src('https://patchwiki.biligame.com/images/ys/8/87/qph3kacdek5tjt4zh3awlfttsdtv5sm.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/04/15/258999284/ff758e8c9934e346c98ad5e864cc097e_6735052592007467103.png')
                .passive().handle(event => {
                    const { hero, heros, combatStatus, talent, trigger } = event;
                    let stsCnt = 0;
                    if (trigger == 'game-start') stsCnt = 5;
                    else if (trigger == 'action-after') {
                        stsCnt += [...heros.flatMap(h => h.heroStatus), ...combatStatus].filter(sts => sts.hasType(STATUS_TYPE.Shield) && sts.id != 123041).length * 2;
                        if (stsCnt > 0 && (talent?.perCnt ?? 0) > 0) stsCnt += 2;
                    }
                    if (stsCnt == 0) return;
                    stsCnt += hero.heroStatus.getUseCnt(123041);
                    return {
                        triggers: ['game-start', 'action-after'],
                        status: [[123041, stsCnt]],
                        exec: () => {
                            if (trigger == 'game-start') return;
                            for (const sts of [...heros.flatMap(h => h.heroStatus), ...combatStatus]) {
                                if (sts.hasType(STATUS_TYPE.Shield)) sts.dispose(false);
                            }
                            if (talent && talent.perCnt > 0) talent.minusPerCnt();
                        }
                    }
                })
        ),

    2305: () => hero(508).name('蚀灭的源焰之主').since('v6.0.0').maxHp(11).maxHp(12, 'v6.3.0').monster().pyro()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/09/09/258999284/4cc93e07a691d8192164e1ac424ad054_4947694412306522143.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/68c0b1b4/2aa84d81075016be2b56bc7963fbc99d.png')
        .normalSkill('虚界玄爪')
        .skills(
            skill('蚀灭火羽').description('{dealDmg}，我方[舍弃]牌组顶部1张牌。')
                .src('https://patchwiki.biligame.com/images/ys/e/e4/lhpb4a32f5zq76s8yueyk638lpgvpyi.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/09/09/258999284/0188e2eb7af013f151e755845d0a0b6d_2165374047345675245.png')
                .elemental().damage(3).cost(3).handle((event, ver) => {
                    event.cmds.discard({ cnt: 1, mode: CMD_MODE.TopPileCard });
                    return { notPreview: ver.gte('v6.1.0') }
                }),
            skill('斫劫源焰').description('{dealDmg}，对所有敌方后台角色造成1点[穿透伤害]。双方[舍弃]牌组顶部3张牌，自身附属1层【sts123051】.')
                .src('https://patchwiki.biligame.com/images/ys/8/86/6y2xa7b5670clz4p8003wpw968bxxud.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/09/09/258999284/66cb6a2a590c642c2de7cbd2c529ee2e_2098939999112434475.png')
                .burst(2).damage(1).cost(3).handle(event => {
                    const { cmds, hero: { heroStatus } } = event;
                    cmds.discard({ cnt: 3, mode: CMD_MODE.TopPileCard }).discard({ cnt: 3, mode: CMD_MODE.TopPileCard, isOppo: true });
                    return { pdmg: 1 + heroStatus.getUseCnt(123051), status: 123051, notPreview: true }
                }),
            skill('忿恨').description('我方每[舍弃]6张卡牌，自身附属1层【sts123051】。')
                .src('https://patchwiki.biligame.com/images/ys/2/21/p4xpaxrbwc50rasjcr4v2ncxcelgmct.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/09/09/258999284/565c62d3863ea70e42d8f691a3279613_7912349647631776754.png')
                .passive().handle(() => ({ triggers: 'game-start', status: 123052 }))
        ),

    2306: () => hero(557).name('金焰绒翼龙暴君').since('v6.4.0').maxHp(11).monster().pyro()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/3c81f7679978b506a4f564ff8c65e374_1316728194635485749.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/699e3484/f17ef867ac6f52eefce8077d38b1c0d1.png')
        .normalSkill('翼斩')
        .skills(
            skill('升腾炽风').description('{dealDmg}，自身附属2层【sts123062】。')
                .src('https://patchwiki.biligame.com/images/ys/e/ee/jv3v8p7znsdk4nkazs9tlaa61sjvhyo.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/6b0596cdcd0525f2d0b60045e7a15803_5605616860627063235.png')
                .elemental().damage(1).cost(3).handle(() => ({ status: [[123062, 2]] })),
            skill('金焰爆轰').description('{dealDmg}，对所有敌方角色造成1点[穿透伤害]，自身附属1层【sts123061】。')
                .src('https://patchwiki.biligame.com/images/ys/9/9d/awaea5l4xqbus6cocjir8vrzr2gmzi1.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/8f0b4016fab01793e2a5b1ab69eb1f42_6537823244984634876.png')
                .burst(2).damage(3).cost(3).handle(() => ({ pdmg: 1, status: 123061 })),
            skill('古老者的血脉').description('【偶数行动阶段开始时：】自身附属1层【sts123061】。')
                .src('https://patchwiki.biligame.com/images/ys/5/5f/finz2l94pxyps43lp4fdq8ublizurbb.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/02/25/288180982/c22a44612144c3abf0c6c27b56d3bb0f_4784423027843795323.png')
                .passive().handle(event => {
                    if (event.round % 2 == 1) return;
                    return { triggers: 'phase-start', status: 123061 }
                }),
        ),

    2401: () => hero(57).name('无相之雷').since('v3.7.0').offline('v2').maxHp(8).monster().electro()
        .src('https://act-upload.mihoyo.com/ys-obc/2023/05/17/183046623/df234a18db1aa6f769ac3b32b0168ebf_4040044349475544115.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/1a3098561b2f1526156ad02d258e6ed5.png')
        .normalSkill(skill => skill('雷晶投射').catalyst())
        .skills(
            skill('猜拳三连击').description('{dealDmg}，然后分别[准备技能]：【rsk24015】和【rsk24016】。')
                .src('https://patchwiki.biligame.com/images/ys/0/03/gxbm4c2a3966ufxlvac2yh21cgawee6.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/bb497b9de8d5f5aaecdecd8b54ad7113_1742166172951785514.png')
                .elemental().damage(2).cost(5).handle(() => ({ status: 124011 })),
            skill('雳霆镇锁').description('{dealDmg}，召唤【smn124013】。')
                .src('https://patchwiki.biligame.com/images/ys/8/8d/pol2fxnr3wl5u430iyzcgv9fzjpds1q.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/0a2d29c148c0c9dda778c3d8387ec4c8_6867523488576292893.png')
                .burst(2).damage(2).cost(3).handle(() => ({ summon: 124013 })),
            skill('雷晶核心').description('战斗开始时，初始附属【sts124014】。')
                .src('https://patchwiki.biligame.com/images/ys/1/13/4tkgv2y83mfzyyum8iifx9wqsjfj8af.png',
                    'https://act-upload.mihoyo.com/ys-obc/2023/05/16/183046623/84c224cb71bd755ebeb0ab587bf22901_3554738173380528607.png')
                .passive().handle(() => ({ triggers: 'game-start', status: 124014 }))
        ),

    2402: () => hero(286).name('雷音权现').since('v4.3.0').monster().electro()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/05/258999284/7577bb07bad6418da34d16e788e56dc7_5139467133099341814.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/2c69a56d98a6aaf7b24319a362568f9f.png')
        .normalSkill(skill => skill('轰霆翼斩').catalyst())
        .skills(
            skill('雷墙倾轧').description('对附属有【sts124022】的敌方角色{dealDmg}。（如果敌方不存在符合条件角色，则改为对出战角色造成伤害）')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_skill_icon_u033pf/1f1b73b917fc25ea3c71c08583037cb1.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/05/258999284/ca84fd08636d380d57da96f9a37e9e7f_7121937516609130674.png')
                .elemental().damage(3).cost(3).handle(event => ({ atkTo: event.eheros.find(h => h.heroStatus.has(124022))?.hidx })),
            skill('轰雷禁锢').description('{dealDmg}，召唤【smn124023】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_skill_icon_u033pf/924d4e27f199d95cde09b26ce36d6e8b.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/05/258999284/eb2b0fb434298a92925563a640f462a9_5945618352718846846.png')
                .burst(2).damage(2).cost(3).handle(() => ({ summon: 124023 })),
            skill('雷霆探知').description('战斗开始时，在敌方场上生成【sts124021】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_skill_icon_u033pf/85101cecf76e834437a758fc19093700.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/05/258999284/eb1d94ce0af17b97f756f8c126a5863a_674902409578889354.png')
                .passive().handle(() => ({ triggers: 'game-start', statusOppo: 124021 }))
        ),

    2403: () => hero(322).name('千年珍珠骏麟').since('v4.4.0').offline('v3').maxHp(8).monster().electro()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/01/25/258999284/6ea12823806de2c2c7fe62d839410c8b_8031642621604475811.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/54bce42537a3bc38d77aa159d8f61355.png')
        .normalSkill('旋尾扇击')
        .skills(
            skill('霞舞鱼群').description('{dealDmg}。；【每回合1次：】如果本角色已附属【sts124032】，则使其[可用次数]+1。')
                .src('https://patchwiki.biligame.com/images/ys/3/3a/fej2c9u7kria1j2btaxy7f9o9k7uuyg.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/01/17/258999284/ba6b95e623fd861b69316a6f649d150c_90481026227323793.png')
                .elemental().damage(3).cost(3).perCnt(1).handle(event => {
                    const { hero: { heroStatus }, skill } = event;
                    const sts124032 = heroStatus.get(124032);
                    if (skill.perCnt <= 0 || !sts124032) return;
                    return {
                        exec: () => {
                            sts124032.addUseCnt();
                            skill.minusPerCnt();
                        }
                    }
                }),
            skill('原海古雷').description('{dealDmg}，本角色附属【sts124032】，召唤【smn124031】。')
                .src('https://patchwiki.biligame.com/images/ys/1/1f/popxzd68zzf3mhig28gkekdxhef63zf.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/01/17/258999284/68b45e352424c4127c47bd9fdee5bd78_7983386802406853220.png')
                .burst(2).damage(1).cost(3).handle(() => ({ status: 124032, summon: 124031 })),
            skill('明珠甲胄').description('战斗开始时，本角色附属【sts124032】。')
                .src('https://patchwiki.biligame.com/images/ys/f/fc/0v3wnltquhqgjaig2kp4o6qicrstkwl.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/01/17/258999284/34245e37e3d9881e1ac466ba3058fead_3899055182644035950.png')
                .passive().handle(() => ({ triggers: 'game-start', status: 124032 }))
        ),

    2404: () => hero(337).name('愚人众·雷萤术士').since('v4.5.0').offline('v4').fatui().electro()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/e7e0e8c1cab4d08764f95d14345c4eef_4303268682366227358.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/84e21c3810a36fda0935379b8fd2a317.png')
        .normalSkill(skill => skill('轰闪落雷').catalyst())
        .skills(
            skill('雾虚之召').description('召唤【smn124041】。')
                .src('https://patchwiki.biligame.com/images/ys/b/ba/gyx575dg0jl0555jhw17pfr0kkge1dg.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/170a763eb069a3f4577b04dbeb73f3a7_245180266074223049.png')
                .elemental().cost(3).handle(() => ({ summon: 124041, statusOppo: 124044 })),
            skill('霆雷之护').description('{dealDmg}，本角色[附着雷元素]，生成【sts124042】并[准备技能]：【rsk24044】。')
                .src('https://patchwiki.biligame.com/images/ys/b/bb/qyleol8t4tzuujvuj3wlfk6h53icvcb.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/03/06/258999284/7ddbd6e73bea8f907590c964c2f88d98_2187578641261417207.png')
                .burst(2).damage(1).cost(3).handle(event => ({ isAttach: true, status: [[124042, event.summons.getUseCnt(124041)], 124043] }))
        ),

    2405: () => hero(369).name('圣骸毒蝎').since('v4.7.0').consecratedBeast().electro()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/379deb8c564c0af89f544ff6bab049d2_839388424690765015.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/a0b7c961a2b65824a4d68d461f059298.png')
        .normalSkill('蝎爪钳击')
        .skills(
            skill('蝎尾锥刺').description('{dealDmg}。；生成1张【crd124051】，随机置入我方牌库顶部2张牌之中。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/ba3107753a28bf55c7279482d9b0c9ed.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/0e1110651dbff69343c8e40bf3c7e93f_6498390434174190990.png')
                .elemental().damage(3).cost(3).handle(({ cmds }) => cmds.addCard(1, 124051, { scope: 2 }).res),
            skill('雷锥散射').description('{dealDmg}，[舍弃]手牌中最多3张【crd124051】，在对方场上生成【sts124052】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/4d58f950df06a277f43a21dcdfa58eb0.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/54dc8816d5fb42528ba84eaefb1a8068_7565040194931804591.png')
                .burst(2).damage(3).cost(3).handle(event => {
                    const { hcards, cmds } = event;
                    const cnt = Math.min(3, hcards.filter(c => c.id == 124051).length);
                    if (cnt == 0) return;
                    cmds.discard({ cnt, card: 124051 });
                    return { statusOppo: [[124052, cnt]] }
                }),
            skill('不朽亡骸·雷').description('回合结束时，生成两张【crd124051】，随机置入我方牌库顶部10张牌中。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/f2c9fb8d451bc79e309ce9f397738a39.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/02cbaf22d48774e6e7cff5203e9562eb_9127079687708650066.png')
                .passive().handle(({ cmds }) => (cmds.addCard(2, 124051, { scope: 10 }), { triggers: 'turn-end' }))
        ),

    2406: () => hero(421).name('深渊咏者·紫电').since('v5.1.0').offline('v5').maxHp(6).monster().electro()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/a4da9c3a6be238f2edb2f7a59187c3ae_1949002269283702790.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u539vg/91a752a687a07ebac5cd8e8241806cc6.png')
        .normalSkill(skill => skill('渊薮落雷').catalyst())
        .skills(
            skill('秘渊虚霆').description('{dealDmg}。；如果目标已[附着雷元素]，则夺取对方1点[充能]。（如果夺取时此角色[充能]已满，则改为由下一个[充能]未满的角色获得[充能]）')
                .src('https://patchwiki.biligame.com/images/ys/8/80/ja71zowdrykselwnuq05wwwtwz98mqz.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/f06197e6de2668bf74bc73a391116c1f_9175472387527320923.png')
                .elemental().damage(3).cost(3).handle(event => {
                    const { eDmgedHero, heros, cmds } = event;
                    if (!eDmgedHero.attachElement.includes(ELEMENT_TYPE.Electro) || eDmgedHero.energy == 0) return;
                    const hidxs = heros.allHidxs({ cdt: h => !h.isFullEnergy, limit: 1 });
                    cmds.getEnergy(-1, { isOppo: true }).getEnergy(1, { hidxs });
                }),
            skill('狂迸骇雷').description('{dealDmg}。如果目标[充能]不多于1，造成的伤害+2。')
                .src('https://patchwiki.biligame.com/images/ys/0/0c/g9ebbv77szz3in5lhcizahlcs1l19ft.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/7315eed5a999d03bf46e6fa40a97d2ab_3785888462903729262.png')
                .burst(2).damage(3).cost(3).handle(event => {
                    if (event.eDmgedHero.energy > 1) return;
                    return { addDmgCdt: 2 }
                }),
            skill('雷之新生').description('战斗开始时，初始附属【sts124061】。')
                .src('https://patchwiki.biligame.com/images/ys/f/f2/38qfb9pun8odt1sp4anaytzwzsitth7.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/07e9c627e0391e19a7a610b4505a827a_6922644027589193780.png')
                .passive().handle(() => ({ triggers: 'game-start', status: 124061 }))
        ),

    2501: () => hero(58).name('魔偶剑鬼').offline('v3').monster().anemo()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/5b21d3abb8dd7245a8f5f540d8049fcb_59481287402207724.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/f6a1743d67ca3e21074e1f0c704c4549.png')
        .normalSkill('一文字')
        .skills(
            skill('孤风刀势').description('召唤【smn125011】。').description('{dealDmg},召唤【smn125011】。', 'v3.4.0')
                .src('https://patchwiki.biligame.com/images/ys/f/f2/gucxzyumx6uaumg6r6ms4czbw32v3gt.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/a72086131fbe3e03201926a46dac48f3_7155522304163694322.png')
                .elemental().damage(1, 'v3.4.0').cost(3).handle(({ talent, cmds }) => (talent && cmds.switchAfter(), { summon: 125011 })),
            skill('霜驰影突').description('召唤【smn125012】。').description('{dealDmg},召唤【smn125012】。', 'v3.4.0')
                .src('https://patchwiki.biligame.com/images/ys/1/17/a8qboxl35nar8vuaho1cewppy0fp43t.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/6df8766388e62c6a97f9898605fb45e2_6047730151662669218.png')
                .elemental().damage(1, 'v3.4.0').cost(3).costCryo(3, 'v7.1.0', 'v3')
                .handle(({ talent, cmds }) => (talent && cmds.switchBefore(), { summon: 125012 })),
            skill('机巧伪天狗抄').description('{dealDmg}，触发我方所有【剑影】召唤物效果。（不消耗其[可用次数]）')
                .src('https://patchwiki.biligame.com/images/ys/f/fd/ren7lbexbnyvrdvn0aqhbrxx6atdoov.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/75142675f9625abbe1d9686f1a7f59b7_6144574132276306286.png')
                .burst(3).damage(4).cost(3)
        ),

    2502: () => hero(287).name('特瓦林').since('v4.3.0').offline('v4').monster().anemo()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/83ef329668e4d3f2521c712881a9a028_6040566226446903836.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/690d318b28b1bde9d7ffc17a337b632b.png')
        .normalSkill('裂爪横击')
        .skills(
            skill('暴风轰击').description('{dealDmg}，目标角色附属【sts125021】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_skill_icon_u084qf/6d5115adf3c4273b26e05690e4222f51.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/8e44228dec3be9b4259aa2adb521583b_5399958061718053885.png')
                .elemental().damage(2).cost(3).handle(() => ({ statusOppo: 125021 })),
            skill('风龙涤流').description('{dealDmg}，然后分别[准备技能]：【rsk25025】和【rsk25026】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_skill_icon_u084qf/8b5ffe13741032cb75964df7fcec0fa2.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/d2d2168c6889018520e518229c610c7b_2627906278875893396.png')
                .elemental().damage(2).cost(5).handle(() => ({ status: 125022 })),
            skill('终天闭幕曲').description('{dealDmg}，所有敌方后台角色附属【sts125021】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_skill_icon_u084qf/dc176e73075e38839e1557815da53cc8.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/ea18fc2d49dac1d270821cc0f318aa9e_7299667602196853258.png')
                .burst(2).damage(5).cost(4).handle(event => ({ statusOppo: 125021, hidxs: event.eheros.getBackHidxs() }))
        ),

    2503: () => hero(370).name('圣骸飞蛇').since('v4.7.0').consecratedBeast().anemo()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/39bdf909aff15f061d4d9ea3d4c2b2ab_472359532850721936.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/c1d78d82c85022519c595a9ab954ebfb.png')
        .normalSkill('旋尾迅击')
        .skills(
            skill('盘绕风引').description('{dealDmg}，抓1张牌。')
                .description('{dealDmg}，抓1张【crd124051】\\；然后，手牌中每有1张【crd124051】，抓1张牌（每回合最多抓2张）。', 'v4.8.0')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/8c6ea09bfd6308bb23bf32d96d640487.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/20afc68783ad98f1da36cc3a5286bee6_5169119727722449200.png')
                .elemental().damage(3).damage(2, 'v4.8.0').cost(3).perCnt(2).handle((event, ver) => {
                    const { hcards, pile, skill, cmds } = event;
                    if (ver.gte('v4.8.0')) return cmds.getCard(1).res;
                    cmds.getCard(1, { card: 124051, isFromPile: true });
                    let cnt = hcards.filter(c => c.id == 124051).length;
                    if (skill.perCnt > 0) {
                        if (hcards.length < 10 && pile.findIndex(c => c.id == 124051) > -1) ++cnt;
                        cnt = Math.min(skill.perCnt, cnt);
                        cmds.getCard(cnt);
                    }
                    return { exec: () => skill.minusPerCnt(cnt) }
                }),
            skill('错落风涡').description('{dealDmg}，[舍弃]手牌中所有的【crd124051】，每[舍弃]2张，此次伤害翻倍1次。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/468894f96582f384ff87859549de0536.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/65225a24479d53ed9bbc0200d6786423_1124235468902631200.png')
                .burst(2).damage(2).cost(3).handle(event => {
                    const { hcards, cmds } = event;
                    const cnt = hcards.filter(c => c.id == 124051).length;
                    cmds.discard({ cnt, card: 124051 })
                    return { multiDmgCdt: 2 ** Math.floor(cnt / 2) }
                }),
            skill('不朽亡骸·风').description('战斗开始时，生成6张【crd124051】，均匀放入牌库。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/b20cdf60cef51f689592487d6587d353.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/3f113b01a3fbab406f2ddb81d9a2a019_675662049327994953.png')
                .passive().handle(({ cmds }) => (cmds.addCard(6, 124051, { isRandom: false }), { triggers: 'game-start' }))
        ),

    2504: () => hero(598).name('黑蛇骑士·斩风之剑').since('v6.7.0').maxHp(12).maxHp(10, 'v7.2.0').monster().anemo()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/06/30/258999284/97f548650afc632c91eeb6fb7376c3aa_6679263965386641545.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a4458de/933f2176018047fdcb59d39488f15ff5.png')
        .normalSkill('半剑技术')
        .skills(
            skill('低位撩斩').description('{dealDmg}，抓1张牌。')
                .src('https://patchwiki.biligame.com/images/ys/f/f6/9uvzhq9wi0m6zmfabjdi1u32oj69wfh.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/06/30/258999284/1f570ffaa861ea7d7fdf8b8223c9608b_2037594231057504996.png')
                .elemental().damage(3).cost(3).handle(({ cmds }) => cmds.getCard(1).res),
            skill('近卫姿态').description('[准备技能]：【rsk25045】，然后[准备技能]：【rsk25046】。')
                .src('https://patchwiki.biligame.com/images/ys/9/9f/970qljt6zk10vqw9osuid9b3xf3kst2.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/06/30/258999284/77029d440c392be935c03d81d7252c53_2980178131583758856.png')
                .burst(2).cost(3).handle(() => ({ status: 125041 })),
            skill('前驱气势').description('我方触发扩散反应，或敌方失去[护盾]、【伤害抵消】状态以及出战状态时，抓1张牌。（每回合1次）')
                .description('我方触发扩散反应，或敌方失去[护盾]、【伤害抵消】状态以及出战状态时，抓1张牌。（每回合2次）', 'v7.2.0')
                .src('https://patchwiki.biligame.com/images/ys/7/76/nh2m4dta3lud00vlua0wlprba01enbb.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/06/30/258999284/22d66b8ad186407ee74151299597a50d_4776296587384746894.png')
                .passive().perCnt(1).perCnt(2, 'v7.2.0').handle(event => {
                    const { skill, sourceStatus, cmds } = event;
                    if (skill.perCnt <= 0) return;
                    const triggers: Trigger[] = ['Swirl', 'other-Swirl'];
                    if (sourceStatus?.hasType(STATUS_TYPE.Shield, STATUS_TYPE.Barrier)) triggers.push('status-destroy-oppo');
                    cmds.getCard(1);
                    return { triggers, exec: () => skill.minusPerCnt() }
                })
        ),

    2601: () => hero(59).name('丘丘岩盔王').offline('v2').maxHp(8, 'v6.4.0', 'v2').hilichurl().geo()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/db05474f6bdc3a5080e141d72c876548_5712469579238063350.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/2886b95ca3fcd79cf72577fd0276cb94.png')
        .normalSkill('Plama Lawa')
        .skills(
            skill('Movo Lawa').description('{dealDmg}。')
                .src('https://patchwiki.biligame.com/images/ys/2/25/8sausa1g74119xvltdmopivnxclkn4l.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/e605c46abaca4c05ff7fcc803d318644_1932728961174964565.png')
                .elemental().damage(3).cost(3).dmgElement(DAMAGE_TYPE.Physical),
            skill('Upa Shato').description('{dealDmg}。')
                .src('https://patchwiki.biligame.com/images/ys/e/ef/jc6xafunhp1qi3wcqemc5wir9d973px.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/a63aaedd24cfbefc634b2ac2a77d5f4f_7864871648075602067.png')
                .burst(2).damage(5).cost(3).dmgElement(DAMAGE_TYPE.Physical),
            skill('魔化：岩盔').description('战斗开始时，初始附属【sts126011】和【sts126012】。')
                .src('https://patchwiki.biligame.com/images/ys/3/3e/i50gzgkih3a45yl3df7hvq6143bw6r9.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/60d5501fc29ffb28bc6d2a435b463b2a_6974894146119719968.png')
                .passive().handle(() => ({ triggers: 'game-start', status: [126011, 126012] }))
        ),

    2602: () => hero(278).name('若陀龙王').since('v4.3.0').offline('v5').monster().geo()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/521fdaa2d51e93166ccbf2a91a1047aa_2809827424052136166.png',
            'https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_card_face_u084qf/1dde94ee671e2a61b42ff051b816f490.png',
            'https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_card_face_u084qf/e1688d349ca1ff0f5f78bb6bdae07b6f.png',
            'https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_card_face_u084qf/8e7128d60419e53054de5daa1e096252.png',
            'https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_card_face_u084qf/6bfb045422ca297b5ead653065fecfbe.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/949d01e6a23ceba1d6adeae6ac445374.png',
            '#MonsterIcon_DahakaIce',
            '#MonsterIcon_DahakaWater',
            '#MonsterIcon_DahakaFire',
            '#MonsterIcon_DahakaElec')
        .normalSkill('碎岩冲撞')
        .skills(
            skill('磅礴之气').description('{dealDmg}，如果发生了结晶反应，则角色[汲取对应元素的力量]。；如果本技能中角色未汲取元素的力量，则附属【sts126021】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_skill_icon_u084qf/5ab059679b08fba559b68f7d361a64be.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/b49c1863d6b6a61ec13501c27d8204bf_1566255463657696734.png')
                .elemental().damage(3).cost(3).handle(event => {
                    const crystallizeEl = event.eheros.getFront().attachElement.find(el => (Object.values<PureElementType>(SWIRL_ELEMENT_TYPE)).includes(el));
                    if (!crystallizeEl) return { status: 126022 }
                }),
            skill('山崩毁阵').description('{dealDmg}，每汲取过一种元素此伤害+1。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_skill_icon_u084qf/3eea73a1f50aaa9ab8f03546a0db4483.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/eeb2325a52556c0f9259eb3d47807c45_994928579787374692.png')
                .burst(2).damage(4).cost(3).handle(event => ({ addDmgCdt: event.hero.heroStatus.getUseCnt(126021) })),
            skill('磐岩百相').description('战斗开始时，初始附属【sts126021】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_skill_icon_u084qf/c7dc740570a4a65821767e0e2ba83529.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/19/258999284/3c29d28a60d100687cf9968a3a278e4d_5040009350976601315.png')
                .passive().handle(() => ({ triggers: 'game-start', status: 126021 }))
        ),

    2603: () => hero(434).name('黄金王兽').since('v5.2.0').monster().geo()
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_card_face_u0263g/50d5c739b78bbfc9456ca75393a85e36.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u0263g/b060baa72903bc181b63c4baa83d430a.png')
        .normalSkill('王狼直击')
        .skills(
            skill('兽境轰召').description('{dealDmg}，并使对方出战角色附属2层【sts126031】，召唤【smn126032】。')
                .src('https://patchwiki.biligame.com/images/ys/5/58/7e3q4ziz9klancofuscufqq9o59c250.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/11/18/258999284/4e3681910d6030538828aaca2d9a8ec4_807642467059739344.png')
                .elemental().damage(2).damage(1, 'v6.0.0').cost(3).handle(event => ({ statusOppo: [[126031, !!event.talent, 2]], summon: 126032 })),
            skill('黄金侵绞').description('{dealDmg}，对所有敌方后台角色造成1点[穿透伤害]，并使所有敌方角色附属【sts126031】。')
                .src('https://patchwiki.biligame.com/images/ys/e/e8/ii9k22imfs6cv033oudl24jprt04vpd.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/11/18/258999284/fa73097822d092389bcf8fff81b90224_4686715611294853097.png')
                .burst(2).damage(3).cost(3).handle(event => {
                    const { eheros, talent, cmds } = event;
                    cmds.getStatus([[126031, !!talent]], { hidxs: eheros.allHidxs(), isOppo: true });
                    return { pdmg: 1 }
                })
        ),

    2604: () => hero(535).name('黑蛇骑士·摧岩之钺').since('v6.2.0').maxHp(12).monster().geo()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/cd339f6736b3400351252001c49bcc08_3072974388265765615.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/67c7f716/6b0da779da3b68ef954646eca97de8d9.png')
        .normalSkill('顶位迅斩')
        .skills(
            skill('斧盾震击').description('{dealDmg}。')
                .src('https://patchwiki.biligame.com/images/ys/6/6d/rmvzlb8ijzthe7kueujes4ywn77sa9q.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/5d52c080e2ba4add7a7784c11c77f73b_6776461233509557648.png')
                .elemental().damage(3).cost(3),
            skill('坚岩姿态').description('自身[附着岩元素]，[准备技能]：【rsk26045】，然后[准备技能]：【rsk26047】。')
                .src('https://patchwiki.biligame.com/images/ys/0/05/3t8r6jlyi5c23j1bykv14re0uufy47z.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/613e8f744522764ebd6b8f67062e232b_4584080494583545370.png')
                .burst(2).cost(3).handle(() => ({ isAttach: true, status: 126042 })),
            skill('攻阵气势').description('如果敌方场上存在【伤害抵消】、[护盾]状态\\；或存在【伤害抵消】、[护盾]出战状态，则我方角色使用技能后，自身附属1层【sts126041】。')
                .src('https://patchwiki.biligame.com/images/ys/5/55/nh2m4dta3lud00vlua0wlprba01enbb.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/12/02/258999284/ec0154083d9656851cbd15a7f881cd86_1936941983190120409.png')
                .passive().variables('hasSubHurt').handle(event => {
                    const { hidx, eheros, eCombatStatus, trigger, skill } = event;
                    if (['skill', 'other-skill'].includes(trigger)) {
                        skill.variables.hasSubHurt = +(eheros.hasSubHurt || eCombatStatus.hasSubHurt);
                    }
                    if (skill.variables.hasSubHurt == 0) return;
                    return { triggers: ['after-skill', 'after-other-skill'], status: 126041, hidxs: hidx }
                }),
        ),

    2605: () => hero(586).name('实验性场力发生装置').since('v6.6.0').maxHp(11).monster().geo()
        .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a0cf9b1/b553e27c80674b330fc4929b182b7093.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/6a0cf9ce/91477535a8d52b6a10c3e91cf2819d83.png')
        .normalSkill('重力应用程式·砸击')
        .skills(
            skill('重力应用程式·点状抵消').description('{dealDmg}，生成2层【sts169】。')
                .src('https://patchwiki.biligame.com/images/ys/3/3d/9ey3xozz1ho95mjplt7r9exqqh1iqbc.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/05/18/258999284/8e8230b0bc926393a0840964860ee208_406387170849819748.png')
                .elemental().damage(2).cost(3).handle(() => ({ status: [[169, 2]] })),
            skill('重力应用程式·削减场域').description('{dealDmg}，生成【sts126051】和【sts126052】，本回合中我方所有后台角色下次「普通攻击」少花费1个[无色元素骰]。')
                .src('https://patchwiki.biligame.com/images/ys/a/a8/g371ogeissjfiqzkt81s7wwlz50zc2s.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/05/18/258999284/e6b79b386c530f81e575a7b26c7825de_4609469044337373983.png')
                .burst(2).damage(3).cost(3).handle(event => {
                    const { cmds, heros } = event;
                    cmds.getStatus(126054, { hidxs: heros.getBackHidxs() });
                    return { status: [126051, 126052] }
                }),
        ),

    2701: () => hero(60).name('翠翎恐蕈').offline('v1').maxHp(12).maxHp(10, 'v6.4.0', 'v1').monster().dendro()
        .src('https://uploadstatic.mihoyo.com/ys-obc/2022/12/05/12109492/83e1eecf95f1e3ba10afad2e2a4de03c_4053328098702513548.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/0c8a00c0737279e0349769448e7a1f35.png')
        .normalSkill('菌王舞步')
        .skills(
            skill('不稳定孢子云').description('{dealDmg}。')
                .src('https://patchwiki.biligame.com/images/ys/4/46/2tjoad0wz0qn966hqp6vvgfvi07izaf.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/875de1c4943f909a4adf7802bbb1034f_3081914478799274881.png')
                .elemental().damage(3).cost(3),
            skill('尾羽豪放').description('{dealDmg}，消耗所有「【sts127011】」层数，每层使本伤害+1。')
                .src('https://patchwiki.biligame.com/images/ys/3/36/gyhrz87493bups3avpelhusplml11gw.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/34525ada2f131e99da075f32283db903_3717723304434052962.png')
                .burst(2).damage(4).cost(3).handle(event => ({ addDmgCdt: event.hero.heroStatus.getUseCnt(127011) })),
            skill('活化激能').description('战斗开始时，初始附属【sts127011】。')
                .src('https://patchwiki.biligame.com/images/ys/7/79/q3o61yegls3thng3z7dns2sykg2voci.png',
                    'https://uploadstatic.mihoyo.com/ys-obc/2022/11/27/12109492/f72847095bda0ccb92781ed3f1c1bb4e_1629774298046012918.png')
                .passive().handle(() => ({ triggers: ['game-start', 'revive'], status: 127011 }))
        ),

    2702: () => hero(371).name('阿佩普的绿洲守望者').since('v4.7.0').monster().dendro()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/59b3a5744a5e0cef3a742cf97ee1a48e_9222353554920937369.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_ud1cjg/6c67691a5ce406ff1ac33796448454ed.png')
        .normalSkill('失乡重击')
        .skills(
            skill('生命流束').description('{dealDmg}，抓1张【crd127021】，生成1层【sts127026】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/a2598b6377145054026356571e3494d6.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/6b6af66686864e881e180633491577b7_1337053029698647969.png')
                .elemental().damage(2).cost(3).handle(({ cmds }) => (cmds.getCard(1, { card: 127021, isFromPile: true }), { statusPre: 127026 })),
            skill('终景迸落').description('{dealDmg}，抓1张【crd127021】，生成2层【sts127026】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/e2b183c009d60ca57023829db15c23fb.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/67a564cb356fc0cfddb1f98658d35573_3718187889744663164.png')
                .burst(2).damage(2).cost(3).handle(({ cmds }) => (cmds.getCard(1, { card: 127021, isFromPile: true }), { statusPre: [[127026, 2]] })),
            skill('增殖感召').description('战斗开始时，生成5张【crd127021】，随机放入牌库。我方召唤4个【smn127022】后，此角色附属【sts127027】，并获得1点[护盾]。')
                .description('战斗开始时，生成6张【crd127021】，随机放入牌库。我方召唤4个【smn127022】后，此角色附属【sts127027】，并获得2点[护盾]。', 'v5.1.0')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20230518cardlanding/picture/665265a425ebbddf512f6c93f35e725d.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/06/04/258999284/d5084bf33845c72c75d6b590a21b3f93_3778267969787494418.png')
                .passive().handle(({ cmds }, ver) => (cmds.addCard(ver.lt('v5.1.0') ? 6 : 5, 127021), { triggers: 'game-start', status: 127029 }))
        ),

    2703: () => hero(422).name('镀金旅团·叶轮舞者').since('v5.1.0').offline('v4').eremite().dendro()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/d817cec7f1b14e0949f458e3b9746fa3_8569570692569956190.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_char_icon_u539vg/3a4c97c13970817f79729204fbc2279c.png')
        .normalSkill('叶轮轻扫')
        .skills(
            skill('蔓延旋舞').description('{dealDmg}，生成1层【sts127033】。')
                .src('https://patchwiki.biligame.com/images/ys/1/10/3uggqlvnngykujm38c9noimrtyt0rr1.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/d69cd6abad732aa60170bc087993b671_5098242204074695402.png')
                .elemental().damage(3).cost(3).handle(() => ({ status: 127033 })),
            skill('厄灵苏醒·草之灵蛇').description('{dealDmg}。整场牌局限制一次，将一张【crd127032】加入我方手牌。')
                .src('https://patchwiki.biligame.com/images/ys/9/9f/38nbbui6agyvv8du9z8di7g5p4z8jyr.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/96b81cdc1ce8dfac226116c9fe43992a_2705445042404454391.png')
                .burst(2).damage(4).cost(3).handle(event => {
                    const { skill: { useCnt }, cmds } = event;
                    if (useCnt == 0) cmds.getCard(1, { card: 127032 });
                }),
            skill('厄灵之能').description('【此角色受到伤害后：】如果此角色生命值不多于7，则获得1点[充能]。（每回合1次）')
                .src('https://patchwiki.biligame.com/images/ys/6/6e/5l8jvgeetqk54cioz7rf7a9ugv4yo26.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2024/10/08/258999284/6f2fc1e2e7ad6747577d954f3db9012f_2120144226908224970.png')
                .passive().handle(event => {
                    const { hero: { hp, hidx }, skill: { useCntPerRound }, getdmg } = event;
                    if (hp - getdmg[hidx] > 7 || useCntPerRound) return;
                    return { triggers: 'getdmg', energy: 1 }
                })
        ),

    2704: () => hero(494).name('贪食匿叶龙山王').since('v5.8.0').maxHp(8).monster().dendro()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/96ffcb7de7285bd7981cbb868e0a33d9_4577622310420998135.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/67c7f716/d6a56a54fa436716a950c4a890f16fa6.png')
        .normalSkill('沉重尾击')
        .skills(
            skill('喷吐草实').description('{dealDmg}，抓1张「料理」牌。')
                .src('https://patchwiki.biligame.com/images/ys/8/89/9enz71x2duiyweel6vsj3hscc3p4yhg.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/a4fe12c07eb0f6c539b8aa0a243a8e91_1978996320864904499.png')
                .elemental().damage(2).cost(3).handle(({ cmds }) => cmds.getCard(1, { subtype: CARD_SUBTYPE.Food, isFromPile: true }).res),
            skill('榴果爆轰').description('{dealDmg}。')
                .src('https://patchwiki.biligame.com/images/ys/8/89/9enz71x2duiyweel6vsj3hscc3p4yhg.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/f4885049dc3a46d945ce86a1f73f73b0_4154092866177049311.png')
                .burst(2).damage(5).dmgElement(DAMAGE_TYPE.Pyro).cost(3),
            skill('贪食之王').description('自身不会【sts303300】。；【我方打出「料理」牌后：】随机附属1层【sts127041】或【sts127042】，或获得1点额外最大生命值。（每回合2次）')
                .src('https://patchwiki.biligame.com/images/ys/4/48/slrbp0n48fnb89ih9jh5nhxtyncs0uh.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2025/07/28/258999284/6257ab91c38de8fbfa765b5d685cebb3_6732283299558524014.png')
                .passive().perCnt(2).handle(event => {
                    const { skill, hidx, trigger, source, sourceHidx, talent, hcard, cmds, random } = event;
                    if (trigger == 'pre-get-status') {
                        return { triggers: isCdt(source == 303300, 'pre-get-status'), isNotAddTask: true, isInvalid: hidx == sourceHidx }
                    }
                    const isFood = trigger == 'card' && hcard?.hasSubtype(CARD_SUBTYPE.Food) && skill.perCnt > 0;
                    const isTalent = trigger == 'trigger' && source == talent?.id;
                    if (isFood || isTalent) {
                        return {
                            triggers: ['card', 'trigger'],
                            exec: () => {
                                const ran = random(2);
                                if (ran == 0) cmds.getStatus(127041, { hidxs: hidx });
                                else if (ran == 1) cmds.getStatus(127042, { hidxs: hidx });
                                else cmds.addMaxHp(1, hidx);
                                if (isFood) skill.minusPerCnt();
                            }
                        }
                    }
                })
        ),

    2705: () => hero(572).name('圣骸牙兽').since('v6.5.0').consecratedBeast().dendro()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2026/04/09/80663279/38583a92c69536525928a01c89c9c256_8070851558250435843.png')
        .avatar('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_icon/69d58cbe/b998ab30c21ae8e20f6240e01cb81384.png')
        .normalSkill('利爪猛击')
        .skills(
            skill('掠能绿波').description('{dealDmg}，从牌组中抓1张【crd124051】。')
                .src('https://patchwiki.biligame.com/images/ys/b/b5/lrxoixnr6xj96xutsqmck7gdznjrda4.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/04/09/80663279/e1d38bec07cfa5ce84fad8d3530e025f_1101470830853027438.png')
                .elemental().damage(2).cost(3).handle(({ cmds }) => cmds.getCard(1, { card: 124051, isFromPile: true }).res),
            skill('横生厄蔓').description('{dealDmg}，如果手牌中存在【crd124051】，则[舍弃]1张并[准备技能]：【rsk27055】。')
                .src('https://patchwiki.biligame.com/images/ys/5/5d/dh0hpbgdbvzl5rx9geemq4m01y7fwly.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/04/09/80663279/9b29dc1cff1a46e02f657f5eb4a8bf31_4123768422811973345.png')
                .burst(2).damage(2).cost(3).handle(event => {
                    const { hcards, cmds } = event;
                    if (!hasObjById(hcards, 124051)) return;
                    cmds.discard({ card: 124051 });
                    return { status: 127051 }
                }),
            skill('亡骸饥渴').description('战斗开始时，生成2张【crd124051】放入牌组底。我方每回合可以额外打出1张【crd124051】。')
                .src('https://patchwiki.biligame.com/images/ys/f/f8/tpyhuqw3meq9sp0dku5ksdr3xd2k0k6.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2026/04/09/80663279/1594a979d127d201365885fcb11e6605_3699164519647751207.png')
                .passive().perCnt(1).handle(event => {
                    const { skill, cmds, source, trigger } = event;
                    if (trigger == 'pre-get-status') {
                        if (skill.perCnt <= 0 || source != 124053) return;
                        return { triggers: 'pre-get-status', isNotAddTask: true, isInvalid: true, exec: () => skill.minusPerCnt() }
                    }
                    cmds.addCard(2, 124051, { isBottom: true });
                    return { triggers: 'game-start' }
                })
        ),

    6301: () => hero().name('焚尽的炽炎魔女').since('v4.3.0').fatui().pyro()
        .src('https://act-upload.mihoyo.com/wiki-user-upload/2023/12/20/258999284/36f1358533325d377d6a4e99eec5918f_6190662149106536998.png')
        .normalSkill(skill => skill('红莲之蛾').catalyst())
        .skills(
            skill('烬灭之鞭').description('{dealDmg}，目标角色附属【sts163011】。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_skill_icon_u033pf/fa766b02212311a6f0d15c0904b7af40.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/20/258999284/5ebe47ad42ad678785def13a30f485ad_5687308121190951050.png')
                .elemental().damage(2).cost(3).handle(() => ({ statusOppo: 163011 })),
            skill('燃焰旋织').description('{dealDmg}。')
                .src('https://act-webstatic.mihoyo.com/hk4e/e20200928calculate/item_skill_icon_u033pf/1dee7d6a7c6efeb3621013c59f051c31.png',
                    'https://act-upload.mihoyo.com/wiki-user-upload/2023/12/20/258999284/456005ca57b543d460e516403de7dd7b_5879470454090240332.png')
                .burst(2).damage(6).cost(3)
        ),

}

export const herosTotal = (version: Version = VERSION[0], force: boolean = false, ignoreVersion: boolean = false) => {
    if (version == 'vlatest') version = VERSION[0];
    const heros: Hero[] = [];
    for (const idx in allHeros) {
        const heroBuilder = allHeros[idx]().version(version);
        if (((heroBuilder.notExist && !ignoreVersion) || heroBuilder.notInHeroPool) && !force) continue;
        heros.push(heroBuilder.id(+idx).done());
    }
    return heros;
}

export const newHero = (version?: Version, options: { diff?: Record<number, Version> } = {}) => {
    return (id: number) => {
        try {
            const dversion = options.diff?.[id] ?? version;
            return allHeros[id]?.().id(id).version(dversion).done() ?? NULL_HERO();
        } catch (e) {
            throw new Error(`not found hero id: ${id}, ${e}`);
        }
    }
}

export const parseHero = (shareId: number, version?: Version, options: { diff?: Record<number, Version>, banList?: number[] } = {}) => {
    const hero = herosTotal(version).find(h => h.shareId == shareId) ?? NULL_HERO();
    if (options.banList?.includes(hero.id)) return NULL_HERO();
    const dversion = options.diff?.[hero.id] ?? version;
    if (dversion == version) return hero;
    return herosTotal(dversion).find(h => h.shareId == shareId) ?? NULL_HERO();
};
