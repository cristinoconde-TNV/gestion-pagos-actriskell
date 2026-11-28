import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinanceContext';
import { createTranslator } from '../lib/i18n';
import { getMadridDateIso } from '../lib/date';
import { CenterExpense, ExpenseCategory, PaymentMethod } from '../types';
import { X, Check, Loader2 } from 'lucide-react';

interface AddExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AddExpenseModal: React.FC<AddExpenseModalProps> = ({ isOpen, onClose }) => {
  const { language } = useAuth();
  const { selectedPeriod, addExpense } = useFinance();
  const t = createTranslator(language);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('rent');
  const [amount, setAmount] = useState<number>(0);
  const [date, setDate] = useState<string>(() => getMadridDateIso());
  const [periodMonth, setPeriodMonth] = useState<string>(selectedPeriod);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTitle('');
    setCategory('rent');
    setAmount(0);
    setDate(getMadridDateIso());
    setPeriodMonth(selectedPeriod);
    setPaymentMethod('cash');
    setInvoiceNumber('');
    setNotes('');
    setIsSubmitting(false);
    setSubmitError(null);
  }, [isOpen, selectedPeriod]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const numericAmount = Number(amount);
    if (!title.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setSubmitError(t('addExpenseModal.invalidAmount'));
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const res = await addExpense({
        title,
        category,
        amount: numericAmount,
        date,
        periodMonth,
        paymentMethod,
        status: 'paid',
        invoiceNumber: invoiceNumber.trim() || undefined,
        notes: notes.trim() || undefined
      });
      if (!res.success) {
        setSubmitError(res.error || t('addExpenseModal.submitError'));
        return;
      }
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 p-0 sm:p-4 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden">
        
        {/* Cabecera Fija con botón de cierre de 44px */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
              {t('addExpenseModal.title')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('addExpenseModal.subtitle')}
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label={t('addExpenseModal.closeAria')}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition touch-manipulation active:scale-95 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Formulario con cuerpo escroleable independiente */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('addExpenseModal.conceptLabel')}
              </label>
              <input
                type="text"
                required
                placeholder={t('addExpenseModal.conceptPlaceholder')}
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-base sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-emerald-500"
              />
            </div>

            {/* Categoría e Importe compacto */}
            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-7 sm:col-span-8">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('addExpenseModal.categoryLabel')}
                </label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value as ExpenseCategory)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-base sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-emerald-500"
                >
                  <option value="rent">{t('addExpenseModal.categories.rent')}</option>
                  <option value="utilities">{t('addExpenseModal.categories.utilities')}</option>
                  <option value="materials">{t('addExpenseModal.categories.materials')}</option>
                  <option value="cleaning">{t('addExpenseModal.categories.cleaning')}</option>
                  <option value="insurance">{t('addExpenseModal.categories.insurance')}</option>
                  <option value="marketing">{t('addExpenseModal.categories.marketing')}</option>
                  <option value="other">{t('addExpenseModal.categories.other')}</option>
                </select>
              </div>

              {/* Importe compacto y bien delimitado */}
              <div className="col-span-5 sm:col-span-4">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('addExpenseModal.amountLabel')}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    placeholder={t('addExpenseModal.amountPlaceholder')}
                    value={amount || ''}
                    onChange={e => setAmount(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3 pr-7 py-2.5 text-base font-black text-slate-900 dark:text-white focus:outline-emerald-500 text-right"
                  />
                  <span className="absolute right-2.5 top-3 text-xs font-bold text-slate-400 pointer-events-none">
                    €
                  </span>
                </div>
              </div>
            </div>

            {/* Fechas con espacio generoso */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('addExpenseModal.paymentDateLabel')}
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-base sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('addExpenseModal.periodMonthLabel')}
                </label>
                <input
                  type="month"
                  value={periodMonth}
                  onChange={e => setPeriodMonth(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-base sm:text-sm font-semibold text-slate-800 dark:text-slate-200 focus:outline-emerald-500"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('addExpenseModal.paymentMethodLabel')}
                </label>
                <select
                  value={paymentMethod}
                  onChange={e => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-base sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-emerald-500"
                >
                  <option value="cash">{t('common.paymentMethods.cash')}</option>
                  <option value="transfer">{t('common.paymentMethods.transfer')}</option>
                  <option value="card">{t('common.paymentMethods.cardCenter')}</option>
                  <option value="bizum">{t('common.paymentMethods.bizum')}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t('addExpenseModal.invoiceLabel')}
                </label>
                <input
                  type="text"
                  placeholder={t('addExpenseModal.invoicePlaceholder')}
                  value={invoiceNumber}
                  onChange={e => setInvoiceNumber(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono text-slate-800 dark:text-slate-200 focus:outline-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t('addExpenseModal.notesLabel')}
              </label>
              <input
                type="text"
                placeholder={t('addExpenseModal.notesPlaceholder')}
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

          {/* Barra Inferior Fija: Siempre a la vista */}
          <div className="sticky bottom-0 z-10 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md flex items-center justify-end gap-3 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="flex-1 sm:flex-none rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition min-h-[44px] flex items-center justify-center disabled:opacity-50"
            >
              {t('addExpenseModal.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-md shadow-emerald-600/20 transition min-h-[44px] disabled:opacity-60"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              <span>{t('addExpenseModal.submit')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
