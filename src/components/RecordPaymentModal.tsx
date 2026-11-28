import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useAcademyData } from '../context/AcademyDataContext';
import { useFinance } from '../context/FinanceContext';
import { PaymentRecord, PaymentMethod, PaymentStatus } from '../types';
import { resolveStudentActivityFee } from '../lib/billing';
import { createTranslator } from '../lib/i18n';
import { getMadridDateIso } from '../lib/date';
import { X, Check, Loader2 } from 'lucide-react';

interface RecordPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPayment?: PaymentRecord | null;
  defaultStudentId?: string;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  isOpen,
  onClose,
  initialPayment,
  defaultStudentId
}) => {
  const { language } = useAuth();
  const { students, activities, teachers } = useAcademyData();
  const { selectedPeriod, recordPayment, updatePayment } = useFinance();
  const t = createTranslator(language);

  const [studentId, setStudentId] = useState<string>(
    initialPayment?.studentId || defaultStudentId || ''
  );

  // Determinar actividades del alumno seleccionado
  const selectedStudent = students.find(s => s.id === studentId);
  const availableActivities = useMemo(() => {
    const ids = selectedStudent?.activities.map(a => a.activityId) || [];
    const enrolled = activities.filter(a => ids.includes(a.id));
    if (
      initialPayment?.activityId &&
      !enrolled.some(a => a.id === initialPayment.activityId)
    ) {
      const initialAct = activities.find(a => a.id === initialPayment.activityId);
      if (initialAct) return [...enrolled, initialAct];
    }
    return enrolled;
  }, [activities, selectedStudent, initialPayment]);

  const [activityId, setActivityId] = useState<string>(
    initialPayment?.activityId || availableActivities[0]?.id || ''
  );

  const selectedActivity = activities.find(a => a.id === activityId);
  const defaultAmt = resolveStudentActivityFee(selectedStudent, selectedActivity, 45);

  const [amount, setAmount] = useState<number>(initialPayment?.amount ?? defaultAmt);
  const [periodMonth, setPeriodMonth] = useState<string>(initialPayment?.periodMonth || selectedPeriod);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(initialPayment?.paymentMethod || 'cash');
  const [status, setStatus] = useState<PaymentStatus>(initialPayment?.status || 'paid');
  const [paymentDate, setPaymentDate] = useState<string>(
    initialPayment?.paymentDate || getMadridDateIso()
  );

  // Por defecto: pago en mano activo al profesor (true)
  const [collectedByTeacher, setCollectedByTeacher] = useState<boolean>(
    initialPayment?.collectedByTeacher ?? true
  );
  const [collectedByTeacherId, setCollectedByTeacherId] = useState<string>(
    initialPayment?.collectedByTeacherId || selectedActivity?.teacherId || ''
  );
  const [notes, setNotes] = useState<string>(initialPayment?.notes || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const nextStudentId = initialPayment?.studentId || defaultStudentId || '';
    const nextStudent = students.find(s => s.id === nextStudentId);
    const nextIds = nextStudent?.activities.map(a => a.activityId) || [];
    const nextAvail = activities.filter(a => nextIds.includes(a.id));
    const nextActivityId = initialPayment?.activityId || nextAvail[0]?.id || '';
    const nextActivity = activities.find(a => a.id === nextActivityId);
    const nextDefaultAmt = resolveStudentActivityFee(nextStudent, nextActivity, 45);

    setStudentId(nextStudentId);
    setActivityId(nextActivityId);
    setAmount(initialPayment?.amount ?? nextDefaultAmt);
    setPeriodMonth(initialPayment?.periodMonth || selectedPeriod);
    setPaymentMethod(initialPayment?.paymentMethod || 'cash');
    setStatus(initialPayment?.status || 'paid');
    setPaymentDate(initialPayment?.paymentDate || getMadridDateIso());
    setCollectedByTeacher(initialPayment?.collectedByTeacher ?? true);
    setCollectedByTeacherId(
      initialPayment?.collectedByTeacherId || nextActivity?.teacherId || ''
    );
    setNotes(initialPayment?.notes || '');
    setIsSubmitting(false);
    setSubmitError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialPayment, defaultStudentId, selectedPeriod]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !studentId || !activityId) return;

    const studentObj = students.find(s => s.id === studentId);
    const actObj = activities.find(a => a.id === activityId);

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      if (initialPayment) {
        const res = await updatePayment(initialPayment.id, {
          studentId,
          studentName: studentObj?.name || initialPayment.studentName,
          activityId,
          activityName: actObj?.name || initialPayment.activityName,
          amount: Number(amount),
          periodMonth,
          paymentMethod,
          status,
          paymentDate: status === 'paid' || status === 'partial' ? paymentDate : undefined,
          collectedByTeacher,
          collectedByTeacherId: collectedByTeacher ? collectedByTeacherId : undefined,
          notes
        });
        if (!res.success) {
          setSubmitError(res.error || t('recordPaymentModal.submitError'));
          return;
        }
      } else {
        const created = await recordPayment({
          studentId,
          studentName: studentObj?.name || t('recordPaymentModal.defaultStudentName'),
          activityId,
          activityName: actObj?.name || t('recordPaymentModal.defaultActivityName'),
          amount: Number(amount),
          periodMonth,
          paymentMethod,
          status,
          paymentDate: status === 'paid' || status === 'partial' ? paymentDate : undefined,
          collectedByTeacher,
          collectedByTeacherId: collectedByTeacher ? collectedByTeacherId : undefined,
          notes
        });
        if (!created) {
          setSubmitError(t('recordPaymentModal.submitError'));
          return;
        }
      }

      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 p-0 sm:p-4 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden">
        
        {/* Cabecera Fija: Siempre visible en móvil y desktop con botón X táctil de 44px */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
              {initialPayment ? t('recordPaymentModal.editTitle') : t('recordPaymentModal.newTitle')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('recordPaymentModal.subtitle')}
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label={t('recordPaymentModal.closeAria')}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition touch-manipulation active:scale-95 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Formulario con cuerpo escroleable independiente */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">
            
            {/* Alumno y Actividad */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('recordPaymentModal.studentLabel')}
                </label>
                <select
                  value={studentId}
                  onChange={e => {
                    const nextStudentId = e.target.value;
                    setStudentId(nextStudentId);
                    const st = students.find(s => s.id === nextStudentId);
                    const stActIds = st?.activities.map(a => a.activityId) || [];
                    const stAvail = activities.filter(a => stActIds.includes(a.id));
                    const nextAct = stAvail[0];
                    setActivityId(nextAct?.id || '');
                    setAmount(resolveStudentActivityFee(st, nextAct, 45));
                    setCollectedByTeacherId(nextAct?.teacherId || '');
                  }}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-base sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-emerald-500"
                >
                  {!studentId && <option value="">—</option>}
                  {students.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('recordPaymentModal.activityLabel')}
                </label>
                <select
                  value={activityId}
                  onChange={e => {
                    const nextActId = e.target.value;
                    setActivityId(nextActId);
                    const nextAct = activities.find(a => a.id === nextActId);
                    setAmount(resolveStudentActivityFee(selectedStudent, nextAct, 45));
                    setCollectedByTeacherId(nextAct?.teacherId || '');
                  }}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-base sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-emerald-500"
                >
                  {!activityId && <option value="">—</option>}
                  {availableActivities.map(a => {
                    const optionFee = resolveStudentActivityFee(selectedStudent, a, 45);
                    return (
                      <option key={a.id} value={a.id}>
                        {a.name} ({optionFee}€)
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Importe (compacto) vs Fechas (anchas y claras) vs Estado */}
            <div className="grid grid-cols-12 gap-3">
              {/* Importe: ancho proporcionado y ajustado (4 cols en desktop, 4 cols en móvil) */}
              <div className="col-span-5 sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('recordPaymentModal.amountLabel')}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={amount}
                    onChange={e => setAmount(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3 pr-7 py-2.5 text-base font-black text-slate-900 dark:text-white focus:outline-emerald-500 text-right"
                    required
                  />
                  <span className="absolute right-2.5 top-3 text-xs font-bold text-slate-400 pointer-events-none">
                    €
                  </span>
                </div>
              </div>

              {/* Mes / Período: espacio generoso para que quepa bien el selector */}
              <div className="col-span-7 sm:col-span-5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('recordPaymentModal.periodLabel')}
                </label>
                <input
                  type="month"
                  value={periodMonth}
                  onChange={e => setPeriodMonth(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-base sm:text-sm font-semibold text-slate-800 dark:text-slate-200 focus:outline-emerald-500"
                  required
                />
              </div>

              {/* Estado */}
              <div className="col-span-12 sm:col-span-4">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('recordPaymentModal.statusLabel')}
                </label>
                <select
                  value={status}
                  onChange={e => setStatus(e.target.value as PaymentStatus)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-base sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-emerald-500 font-bold"
                >
                  <option value="paid">{t('recordPaymentModal.statuses.paid')}</option>
                  <option value="partial">{t('recordPaymentModal.statuses.partial')}</option>
                  <option value="pending">{t('recordPaymentModal.statuses.pending')}</option>
                  <option value="overdue">{t('recordPaymentModal.statuses.overdue')}</option>
                  <option value="exempt">{t('recordPaymentModal.statuses.exempt')}</option>
                  <option value="cancelled">{t('recordPaymentModal.statuses.cancelled')}</option>
                </select>
              </div>
            </div>

            {status === 'paid' && defaultAmt > 0 && Number(amount) > 0 && Number(amount) < defaultAmt && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-50/70 dark:bg-amber-950/25 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                <span>
                  {t('recordPaymentModal.partialWarning', {
                    amount: Number(amount).toFixed(2),
                    expected: defaultAmt.toFixed(2)
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => setStatus('partial')}
                  className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700 transition whitespace-nowrap"
                >
                  {t('recordPaymentModal.markPartialButton')}
                </button>
              </div>
            )}

            {/* Fecha de Pago y Método (con espacio generoso para selector de fecha) */}
            {(status === 'paid' || status === 'partial') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('recordPaymentModal.paymentDateLabel')}
                  </label>
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={e => setPaymentDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-base sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('recordPaymentModal.paymentMethodLabel')}
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-base sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-emerald-500"
                  >
                    <option value="cash">{t('common.paymentMethods.cash')}</option>
                    <option value="transfer">{t('common.paymentMethods.transfer')}</option>
                    <option value="bizum">{t('common.paymentMethods.bizum')}</option>
                    <option value="card">{t('common.paymentMethods.cardDebitCredit')}</option>
                  </select>
                </div>
              </div>
            )}

            {/* Opción Clave: Pago en mano activo por defecto */}
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5 space-y-2">
              <label className="flex items-center gap-3 cursor-pointer select-none min-h-[32px]">
                <input
                  type="checkbox"
                  checked={collectedByTeacher}
                  onChange={e => setCollectedByTeacher(e.target.checked)}
                  className="h-5 w-5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 shrink-0"
                />
                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  {t('recordPaymentModal.collectedByTeacherCheckbox')}
                </span>
              </label>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 pl-8 leading-relaxed">
                {t('recordPaymentModal.collectedByTeacherHint')}
              </p>

              {collectedByTeacher && (
                <div className="pl-8 pt-1">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t('recordPaymentModal.receivingTeacherLabel')}
                  </label>
                  <select
                    value={collectedByTeacherId}
                    onChange={e => setCollectedByTeacherId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200"
                  >
                    {!collectedByTeacherId && <option value="">—</option>}
                    {teachers.map(teacherItem => (
                      <option key={teacherItem.id} value={teacherItem.id}>
                        {teacherItem.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('recordPaymentModal.notesLabel')}
              </label>
              <input
                type="text"
                placeholder={t('recordPaymentModal.notesPlaceholder')}
                value={notes}
                onChange={e => setNotes(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-800 dark:text-slate-200 focus:outline-emerald-500"
              />
            </div>
            {submitError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {submitError}
              </div>
            )}
          </div>

          {/* Barra Inferior Fija: Siempre a la vista en móviles y desktop */}
          <div className="sticky bottom-0 z-10 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md flex items-center justify-end gap-3 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="flex-1 sm:flex-none rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition min-h-[44px] flex items-center justify-center disabled:opacity-50"
            >
              {t('recordPaymentModal.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-md shadow-emerald-600/20 transition min-h-[44px] disabled:opacity-60"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              <span>{initialPayment ? t('recordPaymentModal.updateButton') : t('recordPaymentModal.saveButton')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
