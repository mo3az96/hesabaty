// عمليات بيستخدمها أكتر من مكان
import { useStore } from './store';
import { useAddPerson } from './components/ui';
import { HOUSE_FIXED } from './constants';
import { contribPaid, fixedPaid } from './lib/calc';
import { stamp, today, uid } from './lib/format';
import { houseRow, SH, txRow } from './lib/sheets';
import type { HouseEntry, Tx } from './lib/types';

export function useActions() {
  const { d, setD, w } = useStore();
  const addPerson = useAddPerson();

  async function addTx(o: Partial<Tx> & Pick<Tx, 'type' | 'desc' | 'amount'>): Promise<Tx> {
    const t: Tx = { id: uid('T'), cat: 'عادي', person: '', notes: '', date: today(), ...o };
    await w('appendRows', SH.tx, [[...txRow(t), stamp()]]);
    setD(x => ({ ...x, tx: [...x.tx, t] }));
    if (t.person) await addPerson(t.person);
    return t;
  }
  async function addHouse(o: Partial<HouseEntry> & Pick<HouseEntry, 'kind' | 'desc' | 'amount'>): Promise<HouseEntry> {
    const h: HouseEntry = { id: uid('H'), who: '', notes: '', date: today(), ...o };
    await w('appendRows', SH.house, [[...houseRow(h), stamp()]]);
    setD(x => ({ ...x, house: [...x.house, h] }));
    return h;
  }
  /** مساهمتك في البيت مربوطة ببند "مصاريف البيت" في الثوابت: لما واحد يتسجل التاني بيتسجل */
  async function linkMyContribution(amount: number, date: string) {
    const me = d.contrib.find(c => c.me);
    if (!me || contribPaid(d.house, me, date.slice(0, 7))) return;
    await addHouse({ kind: 'مساهمة', desc: 'مساهمة ' + me.name, amount, who: me.name, date });
  }
  async function linkHouseFixed(amount: number, date: string) {
    const fx = d.fixed.find(f => f.name === HOUSE_FIXED);
    if (!fx || fixedPaid(d.tx, fx, date.slice(0, 7))) return;
    await addTx({ type: 'مصروف', cat: 'ثابت', desc: HOUSE_FIXED, amount, person: fx.person, date });
  }
  return { addTx, addHouse, linkMyContribution, linkHouseFixed, addPerson };
}
