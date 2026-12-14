import unfinished, * as a from './unfinished.js';
import openBlocker, * as b from './openBlocker.js';
import unreviewedMerge, * as c from './unreviewedMerge.js';
import openPr, * as d from './openPr.js';
import staleDocs, * as e from './staleDocs.js';
import busFactor, * as f from './busFactor.js';

export const CHECKS = [
  { ...a.meta, run: unfinished },
  { ...b.meta, run: openBlocker },
  { ...c.meta, run: unreviewedMerge },
  { ...d.meta, run: openPr },
  { ...e.meta, run: staleDocs },
  { ...f.meta, run: busFactor },
];
