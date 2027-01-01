import type { Migration } from './Migration';
import { V1_TO_V2 } from './v1ToV2';
import { V2_TO_V3 } from './v2ToV3';
import { V3_TO_V4 } from './v3ToV4';
import { V4_TO_V5 } from './v4ToV5';
import { V5_TO_V6 } from './v5ToV6';
import { V6_TO_V7 } from './v6ToV7';
import { V7_TO_V8 } from './v7ToV8';
import { V8_TO_V9 } from './v8ToV9';
import { V9_TO_V10 } from './v9ToV10';
import { V10_TO_V11 } from './v10ToV11';
import { V11_TO_V12 } from './v11ToV12';
import { V12_TO_V13 } from './v12ToV13';
import { V13_TO_V14 } from './v13ToV14';
import { V14_TO_V15 } from './v14ToV15';
import { V15_TO_V16 } from './v15ToV16';
import { V16_TO_V17 } from './v16ToV17';
import { V17_TO_V18 } from './v17ToV18';
import { V18_TO_V19 } from './v18ToV19';
import { V19_TO_V20 } from './v19ToV20';
import { V20_TO_V21 } from './v20ToV21';
import { V21_TO_V22 } from './v21ToV22';
import { V22_TO_V23 } from './v22ToV23';
import { V23_TO_V24 } from './v23ToV24';
import { V24_TO_V25 } from './v24ToV25';
import { V25_TO_V26 } from './v25ToV26';
import { V26_TO_V27 } from './v26ToV27';
import { V27_TO_V28 } from './v27ToV28';
import { V28_TO_V29 } from './v28ToV29';
import { V29_TO_V30 } from './v29ToV30';
import { V30_TO_V31 } from './v30ToV31';
import { V31_TO_V32 } from './v31ToV32';
import { V32_TO_V33 } from './v32ToV33';
import { V33_TO_V34 } from './v33ToV34';
import { V34_TO_V35 } from './v34ToV35';
import { V35_TO_V36 } from './v35ToV36';
import { V36_TO_V37 } from './v36ToV37';
import { V37_TO_V38 } from './v37ToV38';
import { V38_TO_V39 } from './v38ToV39';
import { V39_TO_V40 } from './v39ToV40';
import { V40_TO_V41 } from './v40ToV41';
import { V41_TO_V42 } from './v41ToV42';
import { V42_TO_V43 } from './v42ToV43';
import { V43_TO_V44 } from './v43ToV44';
import { V44_TO_V45 } from './v44ToV45';
import { V45_TO_V46 } from './v45ToV46';
import { V46_TO_V47 } from './v46ToV47';
import { V47_TO_V48 } from './v47ToV48';
import { V48_TO_V49 } from './v48ToV49';
import { V49_TO_V50 } from './v49ToV50';
import { V50_TO_V51 } from './v50ToV51';
import { V51_TO_V52 } from './v51ToV52';
import { V52_TO_V53 } from './v52ToV53';
import { V53_TO_V54 } from './v53ToV54';
import { V54_TO_V55 } from './v54ToV55';
import { V55_TO_V56 } from './v55ToV56';
import { V56_TO_V57 } from './v56ToV57';
import { V57_TO_V58 } from './v57ToV58';
import { V58_TO_V59 } from './v58ToV59';
import { V59_TO_V60 } from './v59ToV60';
import { V60_TO_V61 } from './v60ToV61';
import { V61_TO_V62 } from './v61ToV62';
import { V62_TO_V63 } from './v62ToV63';
import { V63_TO_V64 } from './v63ToV64';
import { V64_TO_V65 } from './v64ToV65';
import { V65_TO_V66 } from './v65ToV66';
import { V66_TO_V67 } from './v66ToV67';
import { V67_TO_V68 } from './v67ToV68';
import { V68_TO_V69 } from './v68ToV69';
import { V69_TO_V70 } from './v69ToV70';
import { V70_TO_V71 } from './v70ToV71';
import { V71_TO_V72 } from './v71ToV72';
import { V72_TO_V73 } from './v72ToV73';
import { V73_TO_V74 } from './v73ToV74';
import { V74_TO_V75 } from './v74ToV75';
import { V75_TO_V76 } from './v75ToV76';
import { V76_TO_V77 } from './v76ToV77';
import { V77_TO_V78 } from './v77ToV78';
import { V78_TO_V79 } from './v78ToV79';
import { V79_TO_V80 } from './v79ToV80';
import { V80_TO_V81 } from './v80ToV81';
import { V81_TO_V82 } from './v81ToV82';
import { V82_TO_V83 } from './v82ToV83';
import { V83_TO_V84 } from './v83ToV84';

/**
 * Every migration, oldest first.
 *
 * Raising SAVE_SCHEMA_VERSION from N to N + 1:
 * 1. export a save of version N into `tests/golden-saves/vN.hvsave` before changing anything;
 * 2. add `vNToVN1.ts` here (`from: N, to: N + 1`), working on raw data only;
 * 3. the golden-save test then loads every older version through the whole chain.
 */
export const MIGRATIONS: readonly Migration[] = [
  V1_TO_V2,
  V2_TO_V3,
  V3_TO_V4,
  V4_TO_V5,
  V5_TO_V6,
  V6_TO_V7,
  V7_TO_V8,
  V8_TO_V9,
  V9_TO_V10,
  V10_TO_V11,
  V11_TO_V12,
  V12_TO_V13,
  V13_TO_V14,
  V14_TO_V15,
  V15_TO_V16,
  V16_TO_V17,
  V17_TO_V18,
  V18_TO_V19,
  V19_TO_V20,
  V20_TO_V21,
  V21_TO_V22,
  V22_TO_V23,
  V23_TO_V24,
  V24_TO_V25,
  V25_TO_V26,
  V26_TO_V27,
  V27_TO_V28,
  V28_TO_V29,
  V29_TO_V30,
  V30_TO_V31,
  V31_TO_V32,
  V32_TO_V33,
  V33_TO_V34,
  V34_TO_V35,
  V35_TO_V36,
  V36_TO_V37,
  V37_TO_V38,
  V38_TO_V39,
  V39_TO_V40,
  V40_TO_V41,
  V41_TO_V42,
  V42_TO_V43,
  V43_TO_V44,
  V44_TO_V45,
  V45_TO_V46,
  V46_TO_V47,
  V47_TO_V48,
  V48_TO_V49,
  V49_TO_V50,
  V50_TO_V51,
  V51_TO_V52,
  V52_TO_V53,
  V53_TO_V54,
  V54_TO_V55,
  V55_TO_V56,
  V56_TO_V57,
  V57_TO_V58,
  V58_TO_V59,
  V59_TO_V60,
  V60_TO_V61,
  V61_TO_V62,
  V62_TO_V63,
  V63_TO_V64,
  V64_TO_V65,
  V65_TO_V66,
  V66_TO_V67,
  V67_TO_V68,
  V68_TO_V69,
  V69_TO_V70,
  V70_TO_V71,
  V71_TO_V72,
  V72_TO_V73,
  V73_TO_V74,
  V74_TO_V75,
  V75_TO_V76,
  V76_TO_V77,
  V77_TO_V78,
  V78_TO_V79,
  V79_TO_V80,
  V80_TO_V81,
  V81_TO_V82,
  V82_TO_V83,
  V83_TO_V84,
];
