// @ts-nocheck
import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  TextField,
  Button,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Card,
  CardContent,
  Divider,
  Alert,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  LinearProgress,
  Chip,
  Tooltip,
  IconButton,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Checkbox,
  FormControlLabel,
  InputAdornment,
} from '@mui/material';
import {
  Save as SaveIcon,
  Cancel as CancelIcon,
  PlayArrow as PlayArrowIcon,
  PictureAsPdf as PictureAsPdfIcon,
  Visibility as ViewIcon,
  Download as DownloadIcon,
  CheckCircle as CheckCircleIcon,
  Error as ErrorIcon,
  Search as SearchIcon,
  Close as CloseIcon,
  CalendarMonth as CalendarMonthIcon,
  People as PeopleIcon,
  TableChart as TableChartIcon,
} from '@mui/icons-material';
import { useNavigate, useParams } from '@hrms/router';
import { apiService, API_BASE_URL } from '../../services/api';
import axios from 'axios';
import * as XLSX from 'xlsx';

interface PayrollRecord {
  id?: number;
  employeeId: number;
  employeeName?: string;
  month: string;
  year: number;
  basicSalary: number;
  allowances: {
    hra: number;
    transport: number;     // represents Performance Bonus Earned
    medical: number;       // represents Leave Encashment Earned
    other: number;         // represents Other Allowances Earned
    advanceBonus: number;  // represents Advance Bonus Earned
  };
  deductions: {
    pf: number;
    esi: number;
    tax: number;           // represents Professional Tax
    other: number;         // represents Labor Welfare Fund (Self)
  };
  grossSalary: number;
  totalDeductions: number;
  netSalary: number;
  workingDays: number;
  presentDays: number;
  status: 'DRAFT' | 'PROCESSED' | 'PAID';
  calculationBasis: 'New Government Rule' | 'Old Basis';
  esicCovered: 'Yes' | 'No';
  baseGrossSalary: number;

  // Base excel components (White cells)
  baseBasic: number;
  baseHra: number;
  baseOther: number;
  baseBonus: number;
  baseLeave: number;
  baseAdvance: number;
  pTax: number;
  lwfSelf: number;
  lwfCompany: number;
  usePfCap: boolean;

  // Employer contributions (Section III)
  emrPf: number;
  emrEsic: number;
  emrGratuity: number;
  emrLwf: number;
  companyAdditionalCost: number;
  totalCtc: number;
}

interface BatchRecord {
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  department: string;
  designation: string;
  workingDays: number;
  presentDays: number;
  grossSalary: number;
  totalDeductions: number;
  netSalary: number;
  payrollStatus: string;
  payslipId?: number;
  payslipGenerated?: boolean;
  error?: string;
  payrollPayload?: any;

  // Detailed fields matching Excel structure
  esicCovered?: string;
  baseBasic?: number;
  baseHra?: number;
  baseOther?: number;
  baseBonus?: number;
  baseLeave?: number;
  baseAdvance?: number;
  baseGrossSalary?: number;
  basicSalary?: number;
  allowances?: {
    hra: number;
    transport: number;     // Performance Bonus
    medical: number;       // Leave Encashment
    other: number;         // Other Allowances
    advanceBonus: number;  // Advance Bonus
  };
  deductions?: {
    pf: number;
    esi: number;
    tax: number;           // P.Tax
    other: number;         // LWF Self
    tds?: number;
    covidInsurance?: number;
  };
  emrPf?: number;
  pfAdminCharges?: number;
  emrEsic?: number;
  emrLwf?: number;
  emrGratuity?: number;
  companyAdditionalCost?: number;
  totalCtc?: number;
}

interface SummaryStats {
  totalEmployees: number;
  payrollGenerated: number;
  payslipsGenerated: number;
  failedCount: number;
  completed: boolean;
}

const PayrollForm: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);


  const [loading, setLoading] = useState(false);
  const [employees, setEmployees] = useState<any[]>([]);
  const [summaryViewMode, setSummaryViewMode] = useState<'compact' | 'detailed'>('detailed');
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'success' as 'success' | 'error' | 'warning'
  });

  // Bulk Generation Date Range & Batch State
  const today = new Date();
  const firstDayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  const lastDayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(lastDay.getDate()).padStart(2, '0')}`;

  const [fromDate, setFromDate] = useState<string>(() => sessionStorage.getItem('bulkPayroll_fromDate') || firstDayStr);
  const [toDate, setToDate] = useState<string>(() => sessionStorage.getItem('bulkPayroll_toDate') || lastDayStr);
  const [bulkStatus, setBulkStatus] = useState<'DRAFT' | 'PROCESSED' | 'PAID'>(() => (sessionStorage.getItem('bulkPayroll_bulkStatus') as any) || 'DRAFT');

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isGeneratingPayslips, setIsGeneratingPayslips] = useState<boolean>(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [progressText, setProgressText] = useState<string>('');

  const [batchRecords, setBatchRecords] = useState<BatchRecord[]>(() => {
    try {
      const cached = sessionStorage.getItem('bulkPayroll_batchRecords');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  const [summaryStats, setSummaryStats] = useState<SummaryStats>(() => {
    try {
      const cached = sessionStorage.getItem('bulkPayroll_summaryStats');
      return cached ? JSON.parse(cached) : {
        totalEmployees: 0,
        payrollGenerated: 0,
        payslipsGenerated: 0,
        failedCount: 0,
        completed: false
      };
    } catch {
      return {
        totalEmployees: 0,
        payrollGenerated: 0,
        payslipsGenerated: 0,
        failedCount: 0,
        completed: false
      };
    }
  });

  // Payslip Selection Card / Modal State
  const [isPayslipModalOpen, setIsPayslipModalOpen] = useState<boolean>(false);
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<number[]>([]);
  const [payslipSelectionDate, setPayslipSelectionDate] = useState<string>(() => fromDate ? fromDate.substring(0, 7) : firstDayStr.substring(0, 7));
  const [empSearchQuery, setEmpSearchQuery] = useState<string>('');

  // Payment Sheet Save State
  const [savingPaymentSheet, setSavingPaymentSheet] = useState(false);
  const [paymentSheetSaved, setPaymentSheetSaved] = useState(false);

  const handleSavePaymentSheet = async () => {
    if (batchRecords.length === 0) {
      setSnackbar({ open: true, message: 'No payroll records available to save as payment sheet.', severity: 'warning' });
      return;
    }

    try {
      setSavingPaymentSheet(true);
      const fromDateObj = new Date(fromDate);
      const selectedMonth = fromDateObj.getMonth() + 1;
      const selectedYear = fromDateObj.getFullYear();
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthStr = `${monthNames[selectedMonth - 1]}-${String(selectedYear).slice(-2)}`;

      const validRecords = batchRecords.filter(r => r.payrollStatus !== 'FAILED');
      const res = await apiService.savePaymentSheet({
        month_str: monthStr,
        start_date: fromDate,
        end_date: toDate,
        status: 'DRAFT',
        sheet_data: validRecords
      });

      if (res.success) {
        setPaymentSheetSaved(true);
        setSnackbar({
          open: true,
          message: `Payment sheet for ${monthStr} (${validRecords.length} employees) saved to database successfully!`,
          severity: 'success'
        });
      } else {
        setSnackbar({
          open: true,
          message: res.message || 'Failed to save payment sheet',
          severity: 'error'
        });
      }
    } catch (error: any) {
      console.error('Error saving payment sheet:', error);
      setSnackbar({
        open: true,
        message: 'Error saving payment sheet to database.',
        severity: 'error'
      });
    } finally {
      setSavingPaymentSheet(false);
    }
  };

  useEffect(() => {
    sessionStorage.setItem('bulkPayroll_fromDate', fromDate);
    sessionStorage.setItem('bulkPayroll_toDate', toDate);
    sessionStorage.setItem('bulkPayroll_bulkStatus', bulkStatus);
    sessionStorage.setItem('bulkPayroll_batchRecords', JSON.stringify(batchRecords));
    sessionStorage.setItem('bulkPayroll_summaryStats', JSON.stringify(summaryStats));
  }, [fromDate, toDate, bulkStatus, batchRecords, summaryStats]);

  // Export to Excel handler matching exact corporate structure
  const handleExportExcel = () => {
    if (batchRecords.length === 0) {
      setSnackbar({
        open: true,
        message: 'No payroll records available to export.',
        severity: 'warning'
      });
      return;
    }

    const fromDateObj = new Date(fromDate);
    const periodStr = `${fromDateObj.toLocaleString('default', { month: 'long', year: 'numeric' })}`;

    let totals = {
      baseBasic: 0, baseHra: 0, baseOther: 0, baseBonus: 0, baseLeave: 0, baseAdvance: 0, baseGross: 0,
      proBasic: 0, proHra: 0, proOther: 0, proBonus: 0, proLeave: 0, proAdvance: 0, proGross: 0,
      emyPf: 0, emyEsic: 0, pTax: 0, lwfEe: 0, tds: 0, covid: 0, totDedn: 0, netAmt: 0,
      emrPf: 0, pfAdmin: 0, emrEsic: 0, emrLwf: 0, gratuity: 0, totEmr: 0, ctc: 0
    };

    const rowsHtml = batchRecords.map((record, index) => {
      const proBasic = record.basicSalary ?? 0;
      const proHra = record.allowances?.hra ?? 0;
      const proOther = record.allowances?.other ?? 0;
      const proBonus = record.allowances?.transport ?? 0;
      const proLeave = record.allowances?.medical ?? 0;
      const proAdvance = record.allowances?.advanceBonus ?? 0;
      const proGross = record.grossSalary ?? (proBasic + proHra + proOther + proBonus + proLeave + proAdvance);

      const emyPf = record.deductions?.pf ?? 0;
      const emyEsic = record.deductions?.esi ?? 0;
      const pTax = record.deductions?.tax ?? 0;
      const lwfEe = record.deductions?.other ?? 0;
      const tds = record.deductions?.tds ?? 0;
      const covid = record.deductions?.covidInsurance ?? 0;
      const totDedn = record.totalDeductions ?? (emyPf + emyEsic + pTax + lwfEe + tds + covid);
      const netAmt = record.netSalary ?? Math.max(0, proGross - totDedn);

      const emrPf = record.emrPf ?? 0;
      const pfAdmin = record.pfAdminCharges ?? 0;
      const emrEsic = record.emrEsic ?? 0;
      const emrLwf = record.emrLwf ?? 0;
      const gratuity = record.emrGratuity ?? 0;
      const totEmr = record.companyAdditionalCost ?? (emrPf + pfAdmin + emrEsic + emrLwf + gratuity);
      const ctc = record.totalCtc ?? (proGross + totEmr);

      const baseBasic = record.baseBasic ?? 0;
      const baseHra = record.baseHra ?? 0;
      const baseOther = record.baseOther ?? 0;
      const baseBonus = record.baseBonus ?? 0;
      const baseLeave = record.baseLeave ?? 0;
      const baseAdvance = record.baseAdvance ?? 0;
      const baseGross = record.baseGrossSalary || (baseBasic + baseHra + baseOther + baseBonus + baseLeave + baseAdvance);

      totals.baseBasic += baseBasic; totals.baseHra += baseHra; totals.baseOther += baseOther;
      totals.baseBonus += baseBonus; totals.baseLeave += baseLeave; totals.baseAdvance += baseAdvance; totals.baseGross += baseGross;
      totals.proBasic += proBasic; totals.proHra += proHra; totals.proOther += proOther;
      totals.proBonus += proBonus; totals.proLeave += proLeave; totals.proAdvance += proAdvance; totals.proGross += proGross;
      totals.emyPf += emyPf; totals.emyEsic += emyEsic; totals.pTax += pTax; totals.lwfEe += lwfEe;
      totals.tds += tds; totals.covid += covid; totals.totDedn += totDedn; totals.netAmt += netAmt;
      totals.emrPf += emrPf; totals.pfAdmin += pfAdmin; totals.emrEsic += emrEsic; totals.emrLwf += emrLwf;
      totals.gratuity += gratuity; totals.totEmr += totEmr; totals.ctc += ctc;

      const bgStyle = index % 2 === 0 ? 'background-color:#ffffff;' : 'background-color:#f8fafc;';

      const fmt = (num: number) => num ? num.toLocaleString('en-IN') : '-';
      const fmtN = (num: number) => num ? num.toLocaleString('en-IN') : '0';

      return `
        <tr style="${bgStyle}">
          <td style="text-align:left;font-weight:bold;border:1px solid #cbd5e1;padding:6px 10px;">${record.employeeName || ''}</td>
          <td style="text-align:center;border:1px solid #cbd5e1;padding:6px 10px;">${record.employeeCode || ''}</td>
          <td style="text-align:center;border:1px solid #cbd5e1;padding:6px 10px;">${record.esicCovered || 'No'}</td>
          <td style="text-align:center;border:1px solid #cbd5e1;padding:6px 10px;">${record.workingDays ?? 0}</td>
          <td style="text-align:center;font-weight:bold;border:1px solid #cbd5e1;border-right:2px solid #64748b;padding:6px 10px;">${record.presentDays ?? 0}</td>

          <!-- Rate of Wages -->
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(baseBasic)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(baseHra)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(baseOther)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(baseBonus)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(baseLeave)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(baseAdvance)}</td>
          <td style="text-align:right;font-weight:bold;background-color:#eff6ff;color:#1e40af;border:1px solid #cbd5e1;border-right:2px solid #3b82f6;padding:6px 10px;">${fmtN(baseGross)}</td>

          <!-- Earned Wages -->
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(proBasic)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(proHra)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(proOther)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(proBonus)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(proLeave)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(proAdvance)}</td>
          <td style="text-align:right;font-weight:bold;background-color:#fff1f2;color:#9d174d;border:1px solid #cbd5e1;border-right:2px solid #ec4899;padding:6px 10px;">${fmtN(proGross)}</td>

          <!-- Deductions -->
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(emyPf)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(emyEsic)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(pTax)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(lwfEe)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(tds)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(covid)}</td>
          <td style="text-align:right;font-weight:bold;background-color:#fef2f2;color:#991b1b;border:1px solid #cbd5e1;border-right:2px solid #ef4444;padding:6px 10px;">${fmtN(totDedn)}</td>

          <!-- Net Amt -->
          <td style="text-align:right;font-weight:bold;background-color:#fef9c3;color:#854d0e;border:1px solid #cbd5e1;border-right:2px solid #eab308;padding:6px 10px;">${fmtN(netAmt)}</td>

          <!-- EMR Contribution -->
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(emrPf)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(pfAdmin)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(emrEsic)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(emrLwf)}</td>
          <td style="text-align:right;border:1px solid #cbd5e1;padding:6px 10px;">${fmt(gratuity)}</td>
          <td style="text-align:right;font-weight:bold;background-color:#f0f9ff;color:#0369a1;border:1px solid #cbd5e1;border-right:2px solid #06b6d4;padding:6px 10px;">${fmtN(totEmr)}</td>

          <!-- CTC -->
          <td style="text-align:right;font-weight:bold;background-color:#f0fdf4;color:#166534;border:1px solid #cbd5e1;padding:6px 10px;">${fmtN(ctc)}</td>
        </tr>
      `;
    }).join('');

    const fmtT = (num: number) => num ? num.toLocaleString('en-IN') : '0';

    const totalsHtml = `
      <tr style="background-color:#0f172a;color:#ffffff;font-weight:bold;">
        <td colspan="5" style="text-align:center;border:1px solid #0f172a;padding:8px;font-size:11pt;">TOTAL (All ${batchRecords.length} Employees)</td>
        
        <!-- Rate Totals -->
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.baseBasic)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.baseHra)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.baseOther)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.baseBonus)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.baseLeave)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.baseAdvance)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;background-color:#1e3a8a;color:#ffffff;">${fmtT(totals.baseGross)}</td>

        <!-- Earned Totals -->
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.proBasic)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.proHra)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.proOther)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.proBonus)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.proLeave)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.proAdvance)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;background-color:#831843;color:#ffffff;">${fmtT(totals.proGross)}</td>

        <!-- Deduction Totals -->
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.emyPf)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.emyEsic)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.pTax)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.lwfEe)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.tds)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.covid)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;background-color:#7f1d1d;color:#ffffff;">${fmtT(totals.totDedn)}</td>

        <!-- Net Totals -->
        <td style="text-align:right;border:1px solid #334155;padding:8px;background-color:#713f12;color:#ffffff;">${fmtT(totals.netAmt)}</td>

        <!-- EMR Totals -->
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.emrPf)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.pfAdmin)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.emrEsic)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.emrLwf)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;">${fmtT(totals.gratuity)}</td>
        <td style="text-align:right;border:1px solid #334155;padding:8px;background-color:#0369a1;color:#ffffff;">${fmtT(totals.totEmr)}</td>

        <!-- CTC Total -->
        <td style="text-align:right;border:1px solid #334155;padding:8px;background-color:#14532d;color:#ffffff;">${fmtT(totals.ctc)}</td>
      </tr>
    `;

    const htmlTable = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
      <meta http-equiv="Content-Type" content="text/html; charset=utf-8">
      <!--[if gte mso 9]>
      <xml>
       <x:ExcelWorkbook>
        <x:ExcelWorksheets>
         <x:ExcelWorksheet>
          <x:Name>Payroll Register</x:Name>
          <x:WorksheetOptions>
           <x:DisplayGridlines/>
          </x:WorksheetOptions>
         </x:ExcelWorksheet>
        </x:ExcelWorksheets>
       </x:ExcelWorkbook>
      </xml>
      <![endif]-->
      </head>
      <body style="font-family:'Segoe UI',Arial,sans-serif;">
        <table style="border-collapse:collapse;width:100%;">
          <thead>
            <!-- Title Header -->
            <tr>
              <th colspan="35" style="background-color:#0f172a;color:#ffffff;font-size:16pt;font-weight:bold;text-align:center;padding:12px;">
                COMPANY PAYROLL REGISTER & SALARY SUMMARY
              </th>
            </tr>
            <tr>
              <th colspan="35" style="background-color:#1e293b;color:#cbd5e1;font-size:10pt;text-align:center;padding:6px;">
                Pay Period: ${periodStr} | Total Records: ${batchRecords.length} Employees | Generated on: ${new Date().toLocaleDateString('en-IN')}
              </th>
            </tr>
            <tr><th colspan="35" style="height:10px;background-color:#ffffff;border:none;"></th></tr>

            <!-- Super Headers -->
            <tr>
              <th colspan="5" style="background-color:#334155;color:#ffffff;font-weight:bold;text-align:center;border:1px solid #475569;padding:8px;">EMPLOYEE INFORMATION</th>
              <th colspan="7" style="background-color:#1e40af;color:#ffffff;font-weight:bold;text-align:center;border:1px solid #3b82f6;padding:8px;">RATE OF WAGES (MONTHLY STRUCTURE)</th>
              <th colspan="7" style="background-color:#9d174d;color:#ffffff;font-weight:bold;text-align:center;border:1px solid #ec4899;padding:8px;">EARNED WAGES (ATTENDANCE PRORATED)</th>
              <th colspan="7" style="background-color:#991b1b;color:#ffffff;font-weight:bold;text-align:center;border:1px solid #ef4444;padding:8px;">EMPLOYEE DEDUCTIONS</th>
              <th style="background-color:#854d0e;color:#ffffff;font-weight:bold;text-align:center;border:1px solid #eab308;padding:8px;">NET TAKE-HOME</th>
              <th colspan="6" style="background-color:#0369a1;color:#ffffff;font-weight:bold;text-align:center;border:1px solid #06b6d4;padding:8px;">COMPANY CONTRIBUTION (EMR)</th>
              <th style="background-color:#166534;color:#ffffff;font-weight:bold;text-align:center;border:1px solid #22c55e;padding:8px;">TOTAL CTC</th>
            </tr>

            <!-- Sub Headers -->
            <tr>
              <th style="background-color:#f1f5f9;color:#0f172a;font-weight:bold;text-align:center;border:1px solid #cbd5e1;padding:8px;min-width:180px;">Employee Name</th>
              <th style="background-color:#f1f5f9;color:#0f172a;font-weight:bold;text-align:center;border:1px solid #cbd5e1;padding:8px;min-width:130px;">Employee ID</th>
              <th style="background-color:#f1f5f9;color:#0f172a;font-weight:bold;text-align:center;border:1px solid #cbd5e1;padding:8px;min-width:100px;">ESIC Covered</th>
              <th style="background-color:#f1f5f9;color:#0f172a;font-weight:bold;text-align:center;border:1px solid #cbd5e1;padding:8px;min-width:100px;">Payable Days</th>
              <th style="background-color:#f1f5f9;color:#0f172a;font-weight:bold;text-align:center;border:1px solid #cbd5e1;border-right:2px solid #64748b;padding:8px;min-width:90px;">Paid Days</th>

              <th style="background-color:#dbeafe;color:#1e40af;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:110px;">Basic</th>
              <th style="background-color:#dbeafe;color:#1e40af;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:110px;">HRA</th>
              <th style="background-color:#dbeafe;color:#1e40af;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:120px;">Other Allow</th>
              <th style="background-color:#dbeafe;color:#1e40af;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:120px;">Perf Bonus</th>
              <th style="background-color:#dbeafe;color:#1e40af;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:130px;">Leave Encash</th>
              <th style="background-color:#dbeafe;color:#1e40af;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:120px;">Adv Bonus</th>
              <th style="background-color:#bfdbfe;color:#1e3a8a;font-weight:bold;text-align:right;border:1px solid #cbd5e1;border-right:2px solid #3b82f6;padding:8px;min-width:130px;">Gross</th>

              <th style="background-color:#fce7f3;color:#9d174d;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:110px;">Basic</th>
              <th style="background-color:#fce7f3;color:#9d174d;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:110px;">HRA</th>
              <th style="background-color:#fce7f3;color:#9d174d;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:120px;">Other Allow</th>
              <th style="background-color:#fce7f3;color:#9d174d;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:120px;">Perf Bonus</th>
              <th style="background-color:#fce7f3;color:#9d174d;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:130px;">Leave Encash</th>
              <th style="background-color:#fce7f3;color:#9d174d;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:120px;">Adv Bonus</th>
              <th style="background-color:#fbcfe8;color:#831843;font-weight:bold;text-align:right;border:1px solid #cbd5e1;border-right:2px solid #ec4899;padding:8px;min-width:130px;">Gross</th>

              <th style="background-color:#fee2e2;color:#991b1b;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:110px;">PF 12%</th>
              <th style="background-color:#fee2e2;color:#991b1b;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:110px;">ESIC 0.75%</th>
              <th style="background-color:#fee2e2;color:#991b1b;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:90px;">P.Tax</th>
              <th style="background-color:#fee2e2;color:#991b1b;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:90px;">LWF EE</th>
              <th style="background-color:#fee2e2;color:#991b1b;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:80px;">TDS</th>
              <th style="background-color:#fee2e2;color:#991b1b;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:90px;">Covid</th>
              <th style="background-color:#fca5a5;color:#7f1d1d;font-weight:bold;text-align:right;border:1px solid #cbd5e1;border-right:2px solid #ef4444;padding:8px;min-width:120px;">Tot Dedn</th>

              <th style="background-color:#fef08a;color:#854d0e;font-weight:bold;text-align:right;border:1px solid #cbd5e1;border-right:2px solid #eab308;padding:8px;min-width:130px;">Net Amt</th>

              <th style="background-color:#e0f2fe;color:#0369a1;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:110px;">EMR PF</th>
              <th style="background-color:#e0f2fe;color:#0369a1;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:110px;">PF Admin</th>
              <th style="background-color:#e0f2fe;color:#0369a1;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:110px;">EMR ESIC</th>
              <th style="background-color:#e0f2fe;color:#0369a1;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:100px;">EMR LWF</th>
              <th style="background-color:#e0f2fe;color:#0369a1;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:100px;">Gratuity</th>
              <th style="background-color:#bae6fd;color:#0369a1;font-weight:bold;text-align:right;border:1px solid #cbd5e1;border-right:2px solid #06b6d4;padding:8px;min-width:130px;">Total EMR</th>

              <th style="background-color:#dcfce7;color:#166534;font-weight:bold;text-align:right;border:1px solid #cbd5e1;padding:8px;min-width:140px;">Total CTC</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
            ${totalsHtml}
          </tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([htmlTable], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Payroll_Register_${periodStr.replace(/ /g, '_')}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Single-employee payroll state for Edit mode
  const [payroll, setPayroll] = useState<PayrollRecord>({
    employeeId: 0,
    month: new Date().toISOString().slice(0, 7),
    year: new Date().getFullYear(),
    basicSalary: 0,
    allowances: { hra: 0, transport: 0, medical: 0, other: 0, advanceBonus: 0 },
    deductions: { pf: 0, esi: 0, tax: 0, other: 0 },
    grossSalary: 0,
    totalDeductions: 0,
    netSalary: 0,
    workingDays: 27,
    presentDays: 27,
    status: 'DRAFT',
    calculationBasis: 'Old Basis',
    esicCovered: 'No',
    baseGrossSalary: 29057,
    baseBasic: 0,
    baseHra: 0,
    baseOther: 0,
    baseBonus: 0,
    baseLeave: 0,
    baseAdvance: 0,
    pTax: 0,
    lwfSelf: 0,
    lwfCompany: 0,
    usePfCap: false,
    emrPf: 0,
    emrEsic: 0,
    emrGratuity: 0,
    emrLwf: 0,
    companyAdditionalCost: 0,
    totalCtc: 0,
  });

  useEffect(() => {
    loadEmployees();
    if (isEdit && id) {
      loadPayrollRecord(parseInt(id));
    }
  }, [isEdit, id]);

  useEffect(() => {
    if (isEdit && payroll.employeeId && payroll.month) {
      const [yearStr, monthStr] = payroll.month.split('-');
      const year = parseInt(yearStr, 10);
      const month = parseInt(monthStr, 10);
      
      const fetchAttendance = async () => {
        try {
          const response = await apiService.getEmployeeAttendanceStats(payroll.employeeId, year, month);
          if (response.success && response.data) {
             setPayroll(prev => ({
               ...prev,
               workingDays: response.data.workingDays || 0,
               presentDays: response.data.presentDays || 0,
             }));
          }
        } catch(error) {
          console.warn('Error fetching attendance stats', error);
        }
      };
      fetchAttendance();
    }
  }, [isEdit, payroll.employeeId, payroll.month]);

  useEffect(() => {
    if (isEdit) {
      calculateSalary();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    payroll.workingDays,
    payroll.presentDays,
    payroll.esicCovered,
    payroll.usePfCap,
    payroll.baseBasic,
    payroll.baseHra,
    payroll.baseOther,
    payroll.baseBonus,
    payroll.baseLeave,
    payroll.baseAdvance,
    payroll.pTax,
    payroll.lwfSelf,
    payroll.lwfCompany
  ]);

  const loadEmployees = async () => {
    try {
      const response = await apiService.getEmployees(1, 1000);
      setEmployees(response.data?.content || []);
    } catch (error) {
      console.error('Error loading employees:', error);
      setEmployees([]);
    }
  };

  const loadPayrollRecord = async (payrollId: number) => {
    try {
      setLoading(true);
      const response = await apiService.getPayslipById(payrollId);
      if (response.success && response.data) {
        const data = response.data as any;
        const monthStr = data.month < 10 ? `0${data.month}` : `${data.month}`;
        setPayroll(prev => ({
          ...prev,
          employeeId: data.employee_id,
          month: `${data.year}-${monthStr}`,
          year: data.year,
          baseGrossSalary: data.gross_salary,
          grossSalary: data.gross_salary,
          netSalary: data.net_salary,
          basicSalary: data.gross_salary,
          allowances: { hra: 0, transport: 0, medical: 0, other: 0 },
          deductions: { pf: 0, esi: 0, tax: 0, other: data.gross_salary - data.net_salary },
        }));
      }
    } catch (error) {
      console.error('Error loading payroll record:', error);
    } finally {
      setLoading(false);
    }
  };

  // Salary calculation formula (Reused exactly across single and bulk workflows)
  const computeSalaryForEmployee = (
    workingDays: number,
    presentDays: number,
    salStructure: {
      baseBasic: number;
      baseHra: number;
      baseOther: number;
      baseBonus: number;
      baseLeave: number;
      baseAdvance: number;
      pTax: number;
      lwfSelf: number;
      lwfCompany: number;
      usePfCap: boolean;
      esicCovered: string;
      calculationBasis?: string;
    }
  ) => {
    const ratio = workingDays > 0 ? (presentDays / workingDays) : 0;

    const baseBasic = Number(salStructure.baseBasic) || 0;
    const baseHra = Number(salStructure.baseHra) || 0;
    const baseOther = Number(salStructure.baseOther) || 0;
    const baseBonus = Number(salStructure.baseBonus) || 0;
    const baseLeave = Number(salStructure.baseLeave) || 0;
    const baseAdvance = Number(salStructure.baseAdvance) || 0;

    const proBasic = Math.round(baseBasic * ratio);
    const proHra = Math.round(baseHra * ratio);
    const proOther = Math.round(baseOther * ratio);
    const proBonus = Math.round(baseBonus * ratio);
    const proLeave = Math.round(baseLeave * ratio);
    const proAdvance = Math.round(baseAdvance * ratio);
    const proGross = proBasic + proHra + proOther + proBonus + proLeave + proAdvance;

    // Employee Deductions
    let emyPF = 0;
    if (proGross > 0) {
      if (salStructure.usePfCap) {
        emyPF = proBasic > 15000 ? 1800 : Math.round(proBasic * 0.12);
      } else {
        emyPF = Math.round(proBasic * 0.12);
      }
    }

    const emyESIC = (proGross > 0 && salStructure.esicCovered === 'Yes' && proGross < 21001) ? Math.round(proGross * 0.0075) : 0;

    // Fixed deductions (P.Tax and LWF) apply ONLY if there are positive gross earnings (proGross > 0)
    let rawPTax = proGross > 0 ? Number(salStructure.pTax) || 0 : 0;
    if (rawPTax > 200) rawPTax = 200; // Cap monthly P.Tax at statutory max 200
    const pTax = rawPTax;

    let rawLwfSelf = proGross > 0 ? Number(salStructure.lwfSelf) || 0 : 0;
    if (rawLwfSelf > 25) rawLwfSelf = 10; // Cap monthly LWF at 10
    const lwfSelf = rawLwfSelf;

    let rawLwfCompany = proGross > 0 ? Number(salStructure.lwfCompany) || 0 : 0;
    if (rawLwfCompany > 50) rawLwfCompany = 20; // Cap monthly LWF Employer at 20
    const lwfCompany = rawLwfCompany;

    const totalDeductions = emyPF + emyESIC + pTax + lwfSelf;
    const netSalary = Math.max(0, Math.round(proGross - totalDeductions));

    let emrPf = 0;
    let pfAdminCharges = 0;
    if (proGross > 0) {
      if (salStructure.usePfCap) {
        emrPf = proBasic > 15000 ? 1800 : Math.round(proBasic * 0.12);
        pfAdminCharges = proBasic > 15000 ? 150 : Math.round(proBasic * 0.01);
      } else {
        emrPf = Math.round(proBasic * 0.12);
        pfAdminCharges = Math.round(proBasic * 0.01);
      }
    }

    const emrEsic = (proGross > 0 && salStructure.esicCovered === 'Yes' && proGross < 21001) ? Math.round(proGross * 0.0325) : 0;
    const gratuity = proGross > 0 ? Math.round(proBasic * 15 / 26 / 12) : 0;

    const companyAdditionalCost = emrPf + pfAdminCharges + emrEsic + gratuity + lwfCompany;
    const totalCtc = proGross + companyAdditionalCost;

    return {
      basicSalary: proBasic,
      allowances: {
        hra: proHra,
        transport: proBonus,
        medical: proLeave,
        other: proOther,
        advanceBonus: proAdvance,
      },
      deductions: {
        pf: emyPF,
        esi: emyESIC,
        tax: pTax,
        other: lwfSelf,
      },
      grossSalary: proGross,
      totalDeductions,
      netSalary,
      emrPf,
      pfAdminCharges,
      emrEsic,
      emrGratuity: gratuity,
      emrLwf: lwfCompany,
      companyAdditionalCost,
      totalCtc,
      baseGrossSalary: salStructure.baseGrossSalary || (baseBasic + baseHra + baseOther + baseBonus + baseLeave + baseAdvance),
      baseBasic,
      baseHra,
      baseOther,
      baseBonus,
      baseLeave,
      baseAdvance,
      pTax: Number(salStructure.pTax) || 0,
      lwfSelf: Number(salStructure.lwfSelf) || 0,
      lwfCompany: Number(salStructure.lwfCompany) || 0,
      usePfCap: salStructure.usePfCap,
      esicCovered: salStructure.esicCovered,
      calculationBasis: salStructure.calculationBasis || 'Old Basis'
    };
  };

  const calculateSalary = () => {
    const calc = computeSalaryForEmployee(payroll.workingDays, payroll.presentDays, {
      baseBasic: payroll.baseBasic,
      baseHra: payroll.baseHra,
      baseOther: payroll.baseOther,
      baseBonus: payroll.baseBonus,
      baseLeave: payroll.baseLeave,
      baseAdvance: payroll.baseAdvance,
      pTax: payroll.pTax,
      lwfSelf: payroll.lwfSelf,
      lwfCompany: payroll.lwfCompany,
      usePfCap: payroll.usePfCap,
      esicCovered: payroll.esicCovered,
      calculationBasis: payroll.calculationBasis
    });

    setPayroll(prev => ({
      ...prev,
      ...calc
    }));
  };

  // Helper to load salary structure from appointment letter, offer letter, or employee record
  const fetchEmployeeSalaryStructure = async (emp: any) => {
    const employeeId = emp.id;
    const firstName = emp.firstName ? emp.firstName.trim() : '';

    // 1. Try Appointment Letter by employee_id or candidate_name
    try {
      const myRes = await axios.get(`${API_BASE_URL}/api/hrms/appointment-letters/my-letters/${employeeId}`);
      let targetLetterId: number | null = null;
      let letterDetailsData: any = null;

      if (myRes.data.success && myRes.data.data && myRes.data.data.length > 0) {
        targetLetterId = myRes.data.data[0].id;
      } else {
        const listRes = await axios.get(`${API_BASE_URL}/api/hrms/appointment-letters/list`);
        if (listRes.data.success && Array.isArray(listRes.data.data)) {
          const matched = listRes.data.data.find((l: any) => 
            (l.employee_id && Number(l.employee_id) === Number(employeeId)) ||
            (l.candidate_name && firstName && l.candidate_name.toLowerCase().includes(firstName.toLowerCase()))
          );
          if (matched) {
            targetLetterId = matched.id;
          }
        }
      }

      if (targetLetterId) {
        const detailsResponse = await axios.get(`${API_BASE_URL}/api/hrms/appointment-letters/${targetLetterId}`);
        if (detailsResponse.data.success && detailsResponse.data.data) {
          letterDetailsData = detailsResponse.data.data;
          const offerData = typeof letterDetailsData.appointment_data === 'string' 
            ? JSON.parse(letterDetailsData.appointment_data) 
            : (letterDetailsData.appointment_data || {});
          
          const baseGross = Number(offerData.grossSalary) || Number(letterDetailsData.monthly_ctc) || Number(offerData.monthlyCTC) || 0;
          if (baseGross > 0) {
            const baseBasic = Number(offerData.basicSalary) || Number(offerData.baseBasic) || Math.round(baseGross * 0.5);
            const baseHra = Number(offerData.hra) || Number(offerData.baseHra) || 0;
            
            const baseBonus = Number(offerData.performanceBonus) || Number(offerData.baseBonus) || 0;
            const baseLeave = Number(offerData.leaveEncashment) || Number(offerData.baseLeave) || 0;
            const baseAdvance = Number(offerData.advanceBonus) || Number(offerData.baseAdvance) || 0;

            const baseOther = Number(offerData.otherAllowances) || Number(offerData.baseOther) || Math.max(0, baseGross - (baseBasic + baseHra + baseBonus + baseLeave + baseAdvance));

            return {
              baseGrossSalary: baseGross,
              baseBasic,
              baseHra,
              baseOther,
              baseBonus,
              baseLeave,
              baseAdvance,
              pTax: (offerData.pTax !== undefined && offerData.pTax !== null && offerData.pTax !== '') 
                ? Number(offerData.pTax) 
                : ((offerData.tax !== undefined && offerData.tax !== null && offerData.tax !== '') ? Number(offerData.tax) : (baseGross > 0 ? 200 : 0)),
              lwfSelf: (offerData.lwfEmployee !== undefined && offerData.lwfEmployee !== null && offerData.lwfEmployee !== '') 
                ? Number(offerData.lwfEmployee) 
                : ((offerData.lwfSelf !== undefined && offerData.lwfSelf !== null && offerData.lwfSelf !== '') ? Number(offerData.lwfSelf) : (baseGross > 0 ? 10 : 0)),
              lwfCompany: (offerData.lwfEmployer !== undefined && offerData.lwfEmployer !== null && offerData.lwfEmployer !== '') 
                ? Number(offerData.lwfEmployer) 
                : ((offerData.lwfCompany !== undefined && offerData.lwfCompany !== null && offerData.lwfCompany !== '') ? Number(offerData.lwfCompany) : (baseGross > 0 ? 20 : 0)),
              usePfCap: offerData.usePfCap !== undefined 
                ? Boolean(offerData.usePfCap) 
                : ((offerData.emyPF !== undefined && Number(offerData.basicSalary || baseBasic) > 15000) 
                    ? (Number(offerData.emyPF) <= 1800) 
                    : true),
              esicCovered: offerData.esicCovered || 'No',
              calculationBasis: offerData.calculationBasis || 'Old Basis'
            };
          }
        }
      }
    } catch (error) {
      console.warn(`Error loading appointment letter for employee ${employeeId}:`, error);
    }

    // 2. Try Offer Letter by employee_id or candidate_name
    try {
      const myRes = await axios.get(`${API_BASE_URL}/api/hrms/offer-letters/my-letters/${employeeId}`);
      let targetOfferId: number | null = null;
      let offerDetailsData: any = null;

      if (myRes.data.success && myRes.data.data && myRes.data.data.length > 0) {
        targetOfferId = myRes.data.data[0].id;
      } else {
        const listRes = await axios.get(`${API_BASE_URL}/api/hrms/offer-letters/list`);
        if (listRes.data.success && Array.isArray(listRes.data.data)) {
          const matched = listRes.data.data.find((l: any) => 
            (l.employee_id && Number(l.employee_id) === Number(employeeId)) ||
            (l.candidate_name && firstName && l.candidate_name.toLowerCase().includes(firstName.toLowerCase()))
          );
          if (matched) {
            targetOfferId = matched.id;
          }
        }
      }

      if (targetOfferId) {
        const detailsResponse = await axios.get(`${API_BASE_URL}/api/hrms/offer-letters/${targetOfferId}`);
        if (detailsResponse.data.success && detailsResponse.data.data) {
          offerDetailsData = detailsResponse.data.data;
          const offerData = typeof offerDetailsData.offer_data === 'string' 
            ? JSON.parse(offerDetailsData.offer_data) 
            : (offerDetailsData.offer_data || {});
          
          const baseGross = Number(offerData.grossSalary) || Number(offerDetailsData.monthly_ctc) || Number(offerData.monthlyCTC) || 0;
          if (baseGross > 0) {
            const baseBasic = Number(offerData.basicSalary) || Number(offerData.baseBasic) || Math.round(baseGross * 0.5);
            const baseHra = Number(offerData.hra) || Number(offerData.baseHra) || 0;
            
            const baseBonus = Number(offerData.performanceBonus) || Number(offerData.baseBonus) || 0;
            const baseLeave = Number(offerData.leaveEncashment) || Number(offerData.baseLeave) || 0;
            const baseAdvance = Number(offerData.advanceBonus) || Number(offerData.baseAdvance) || 0;

            const baseOther = Number(offerData.otherAllowances) || Number(offerData.baseOther) || Math.max(0, baseGross - (baseBasic + baseHra + baseBonus + baseLeave + baseAdvance));

            return {
              baseGrossSalary: baseGross,
              baseBasic,
              baseHra,
              baseOther,
              baseBonus,
              baseLeave,
              baseAdvance,
              pTax: (offerData.pTax !== undefined && offerData.pTax !== null && offerData.pTax !== '') 
                ? Number(offerData.pTax) 
                : ((offerData.tax !== undefined && offerData.tax !== null && offerData.tax !== '') ? Number(offerData.tax) : (baseGross > 0 ? 20 : 0)),
              lwfSelf: (offerData.lwfEmployee !== undefined && offerData.lwfEmployee !== null && offerData.lwfEmployee !== '') 
                ? Number(offerData.lwfEmployee) 
                : ((offerData.lwfSelf !== undefined && offerData.lwfSelf !== null && offerData.lwfSelf !== '') ? Number(offerData.lwfSelf) : (baseGross > 0 ? 10 : 0)),
              lwfCompany: (offerData.lwfEmployer !== undefined && offerData.lwfEmployer !== null && offerData.lwfEmployer !== '') 
                ? Number(offerData.lwfEmployer) 
                : ((offerData.lwfCompany !== undefined && offerData.lwfCompany !== null && offerData.lwfCompany !== '') ? Number(offerData.lwfCompany) : (baseGross > 0 ? 20 : 0)),
              usePfCap: offerData.usePfCap !== undefined 
                ? Boolean(offerData.usePfCap) 
                : ((offerData.emyPF !== undefined && Number(offerData.basicSalary || baseBasic) > 15000) 
                    ? (Number(offerData.emyPF) <= 1800) 
                    : true),
              esicCovered: offerData.esicCovered || 'No',
              calculationBasis: offerData.calculationBasis || 'Old Basis'
            };
          }
        }
      }
    } catch (error) {
      console.warn(`Error loading offer letter for employee ${employeeId}:`, error);
    }

    // 3. Check employee's own salary column if present in employee record
    const empSalary = Number(emp.salary) || Number(emp.monthly_ctc) || 0;
    if (empSalary > 0) {
      const baseBasic = Math.round(empSalary * 0.5);
      const baseHra = 0;
      const baseOther = Math.max(0, empSalary - (baseBasic + baseHra));
      return {
        baseGrossSalary: empSalary,
        baseBasic,
        baseHra,
        baseOther,
        baseBonus: 0,
        baseLeave: 0,
        baseAdvance: 0,
        pTax: 200,
        lwfSelf: 10,
        lwfCompany: 20,
        usePfCap: true,
        esicCovered: 'No',
        calculationBasis: 'Old Basis'
      };
    }

    // Default to 0 for all salary components if no offer letter / appointment letter / salary exists
    return {
      baseGrossSalary: 0,
      baseBasic: 0,
      baseHra: 0,
      baseOther: 0,
      baseBonus: 0,
      baseLeave: 0,
      baseAdvance: 0,
      pTax: 0,
      lwfSelf: 0,
      lwfCompany: 0,
      usePfCap: false,
      esicCovered: 'No',
      calculationBasis: 'Old Basis'
    };
  };


  // Bulk Payroll Generation handler
  const handleGenerateBulkPayroll = async () => {
    if (!fromDate || !toDate) {
      setSnackbar({ open: true, message: 'Please select both From Date and To Date', severity: 'error' });
      return;
    }

    if (new Date(fromDate) > new Date(toDate)) {
      setSnackbar({ open: true, message: 'From Date cannot be after To Date', severity: 'error' });
      return;
    }

    try {
      setIsProcessing(true);
      setProgressPercent(5);
      setProgressText('Fetching active employees...');
      setBatchRecords([]);
      setSummaryStats({
        totalEmployees: 0,
        payrollGenerated: 0,
        payslipsGenerated: 0,
        failedCount: 0,
        completed: false
      });

      // 1. Fetch active employees
      const empRes = await apiService.getEmployees(1, 1000);
      let allEmps: any[] = [];
      if (empRes.success && empRes.data?.content) {
        allEmps = empRes.data.content;
      }

      // Filter active employees
      const activeEmps = allEmps.filter((e: any) => e.status === 'ACTIVE' || !e.status);

      if (activeEmps.length === 0) {
        setSnackbar({ open: true, message: 'No active employees found to generate payroll.', severity: 'warning' });
        setIsProcessing(false);
        return;
      }

      // 2. Fetch existing payslips for duplicate handling
      const payslipRes = await apiService.getPayslips();
      const existingPayslips: any[] = payslipRes.success && payslipRes.data ? payslipRes.data : [];

      const fromDateObj = new Date(fromDate);
      const selectedMonth = fromDateObj.getMonth() + 1;
      const selectedYear = fromDateObj.getFullYear();

      const records: BatchRecord[] = [];
      let generatedCount = 0;
      let failedCount = 0;

      // 3. Loop through every employee
      for (let i = 0; i < activeEmps.length; i++) {
        const emp = activeEmps[i];
        const pct = Math.round(((i + 1) / activeEmps.length) * 80) + 10;
        setProgressPercent(pct);
        setProgressText(`Processing ${i + 1} of ${activeEmps.length}: ${emp.firstName} ${emp.lastName} (${emp.employeeId || 'EMP-' + emp.id})`);

        try {
          // Calculate attendance for date range
          let workingDays = 0;
          let presentDays = 0;

          const rangeRes = await apiService.getEmployeeAttendanceRangeStats(emp.id, fromDate, toDate);
          if (rangeRes.success && rangeRes.data) {
            workingDays = rangeRes.data.workingDays || 0;
            presentDays = rangeRes.data.presentDays || 0;
          } else {
            const start = new Date(fromDate);
            const end = new Date(toDate);
            const diffTime = Math.abs(end.getTime() - start.getTime());
            workingDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
            presentDays = 0;
          }

          // Fetch employee salary structure
          const salStruct = await fetchEmployeeSalaryStructure(emp);


          // Calculate salary components using existing logic
          const calcRes = computeSalaryForEmployee(workingDays, presentDays, salStruct);

          const payrollDataPayload = {
            employeeId: emp.id,
            employeeName: `${emp.firstName} ${emp.lastName}`,
            fromDate,
            toDate,
            month: `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`,
            year: selectedYear,
            workingDays,
            presentDays,
            status: bulkStatus,
            baseGrossSalary: salStruct.baseGrossSalary || calcRes.grossSalary,
            basicSalary: calcRes.basicSalary,
            allowances: calcRes.allowances,
            deductions: calcRes.deductions,
            grossSalary: calcRes.grossSalary,
            totalDeductions: calcRes.totalDeductions,
            netSalary: calcRes.netSalary,
            baseBasic: calcRes.baseBasic,
            baseHra: calcRes.baseHra,
            baseOther: calcRes.baseOther,
            baseBonus: calcRes.baseBonus,
            baseLeave: calcRes.baseLeave,
            baseAdvance: calcRes.baseAdvance,
            pTax: calcRes.pTax,
            lwfSelf: calcRes.lwfSelf,
            lwfCompany: calcRes.lwfCompany,
            usePfCap: calcRes.usePfCap,
            esicCovered: calcRes.esicCovered,
            calculationBasis: calcRes.calculationBasis,
            emrPf: calcRes.emrPf,
            emrEsic: calcRes.emrEsic,
            emrGratuity: calcRes.emrGratuity,
            emrLwf: calcRes.emrLwf,
            companyAdditionalCost: calcRes.companyAdditionalCost,
            totalCtc: calcRes.totalCtc,
          };

          const payslipPayload = {
            employee_id: emp.id,
            month: selectedMonth,
            year: selectedYear,
            gross_salary: calcRes.grossSalary,
            net_salary: calcRes.netSalary,
            payroll_data: payrollDataPayload,
          };

          // Keep track of existing duplicate but DO NOT save to DB yet (save when Generate Payslip is clicked)
          const existing = existingPayslips.find(
            (p: any) => p.employee_id === emp.id && Number(p.month) === selectedMonth && Number(p.year) === selectedYear
          );

          let createdPayslipId: number | undefined = existing ? existing.id : undefined;

          generatedCount++;

          const pfAdminCharges = (calcRes.basicSalary > 0 ? (calcRes.usePfCap && calcRes.basicSalary > 15000 ? 150 : Math.round(calcRes.basicSalary * 0.01)) : 0);

          records.push({
            employeeId: emp.id,
            employeeCode: emp.employeeId || `EMP-${emp.id}`,
            employeeName: `${emp.firstName} ${emp.lastName}`,
            department: emp.departmentName || emp.department?.name || 'N/A',
            designation: emp.designationName || emp.designation?.name || 'N/A',
            workingDays,
            presentDays,
            grossSalary: calcRes.grossSalary,
            totalDeductions: calcRes.totalDeductions,
            netSalary: calcRes.netSalary,
            payrollStatus: bulkStatus,
            payslipId: createdPayslipId,
            payslipGenerated: false,
            payrollPayload: payslipPayload,

            // Detailed Excel structure values
            esicCovered: calcRes.esicCovered || 'No',
            baseBasic: calcRes.baseBasic || 0,
            baseHra: calcRes.baseHra || 0,
            baseOther: calcRes.baseOther || 0,
            baseBonus: calcRes.baseBonus || 0,
            baseLeave: calcRes.baseLeave || 0,
            baseAdvance: calcRes.baseAdvance || 0,
            baseGrossSalary: calcRes.baseGrossSalary || (calcRes.baseBasic + calcRes.baseHra + calcRes.baseOther + calcRes.baseBonus + calcRes.baseLeave + calcRes.baseAdvance),
            basicSalary: calcRes.basicSalary || 0,
            allowances: calcRes.allowances || { hra: 0, transport: 0, medical: 0, other: 0, advanceBonus: 0 },
            deductions: calcRes.deductions || { pf: 0, esi: 0, tax: 0, other: 0, tds: 0, covidInsurance: 0 },
            emrPf: calcRes.emrPf || 0,
            pfAdminCharges: calcRes.pfAdminCharges || 0,
            emrEsic: calcRes.emrEsic || 0,
            emrLwf: calcRes.emrLwf || 0,
            emrGratuity: calcRes.emrGratuity || 0,
            companyAdditionalCost: calcRes.companyAdditionalCost || 0,
            totalCtc: calcRes.totalCtc || 0
          });

        } catch (err: any) {
          console.error(`Failed to generate payroll for employee ${emp.id}:`, err);
          failedCount++;
          records.push({
            employeeId: emp.id,
            employeeCode: emp.employeeId || `EMP-${emp.id}`,
            employeeName: `${emp.firstName} ${emp.lastName}`,
            department: emp.departmentName || emp.department?.name || 'N/A',
            designation: emp.designationName || emp.designation?.name || 'N/A',
            workingDays: 0,
            presentDays: 0,
            grossSalary: 0,
            totalDeductions: 0,
            netSalary: 0,
            payrollStatus: 'FAILED',
            error: err.message || 'Failed to generate payroll record'
          });
        }
      }

      setBatchRecords(records);
      setProgressPercent(100);
      setProgressText('Payroll generation completed!');
      setPaymentSheetSaved(false);

      setSummaryStats({
        totalEmployees: activeEmps.length,
        payrollGenerated: generatedCount,
        payslipsGenerated: 0,
        failedCount,
        completed: true
      });

      setSnackbar({
        open: true,
        message: `Bulk payroll generated successfully! ${generatedCount} generated, ${failedCount} failed.`,
        severity: failedCount === 0 ? 'success' : 'warning'
      });

    } catch (error: any) {
      console.error('Error during bulk payroll generation:', error);
      setSnackbar({ open: true, message: 'Bulk payroll generation failed. Please try again.', severity: 'error' });
    } finally {
      setIsProcessing(false);
    }
  };

  // Handler to open the Payslip Generation Card/Dialog
  const handleOpenPayslipModal = () => {
    if (batchRecords.length === 0) {
      setSnackbar({ open: true, message: 'No payroll records found to generate payslips.', severity: 'warning' });
      return;
    }

    const validRecords = batchRecords.filter(r => r.payrollStatus !== 'FAILED');
    if (validRecords.length === 0) {
      setSnackbar({ open: true, message: 'No valid payroll records found for payslip generation.', severity: 'warning' });
      return;
    }

    // Default select all valid employee records
    setSelectedEmployeeIds(validRecords.map(r => r.employeeId));
    if (fromDate) {
      setPayslipSelectionDate(fromDate.substring(0, 7));
    }
    setEmpSearchQuery('');
    setIsPayslipModalOpen(true);
  };

  // Toggle All / Uncheck All handler
  const handleToggleSelectAll = (checked: boolean) => {
    const validRecords = batchRecords.filter(r => r.payrollStatus !== 'FAILED');
    if (checked) {
      setSelectedEmployeeIds(validRecords.map(r => r.employeeId));
    } else {
      setSelectedEmployeeIds([]);
    }
  };

  // Toggle individual employee selection
  const handleToggleEmployee = (empId: number) => {
    setSelectedEmployeeIds(prev =>
      prev.includes(empId) ? prev.filter(id => id !== empId) : [...prev, empId]
    );
  };

  // Proceed button handler: generate payslips for selected employees and chosen date
  const handleProceedGeneratePayslips = async () => {
    if (selectedEmployeeIds.length === 0) {
      setSnackbar({ open: true, message: 'Please select at least one employee.', severity: 'warning' });
      return;
    }

    try {
      setIsGeneratingPayslips(true);
      let payslipsCount = 0;
      let payslipFailures = 0;

      const [selectedYearStr, selectedMonthStr] = (payslipSelectionDate || fromDate.substring(0, 7)).split('-');
      const customYear = parseInt(selectedYearStr, 10);
      const customMonth = parseInt(selectedMonthStr, 10);

      const updatedRecords = [...batchRecords];
      const recordsToProcess = updatedRecords.filter(
        r => selectedEmployeeIds.includes(r.employeeId) && r.payrollStatus !== 'FAILED'
      );

      for (let i = 0; i < recordsToProcess.length; i++) {
        const rec = recordsToProcess[i];
        setProgressText(`Generating Payslip PDF ${i + 1} of ${recordsToProcess.length}: ${rec.employeeName}`);

        try {
          let finalPayslipId = rec.payslipId;
          const payloadToUse = rec.payrollPayload ? {
            ...rec.payrollPayload,
            month: !isNaN(customMonth) ? customMonth : rec.payrollPayload.month,
            year: !isNaN(customYear) ? customYear : rec.payrollPayload.year,
          } : null;

          if (payloadToUse) {
            if (finalPayslipId) {
              await apiService.updatePayslip(finalPayslipId, payloadToUse as any);
            } else {
              const createRes = await apiService.createPayslip(payloadToUse as any);
              finalPayslipId = createRes.id || (createRes.data ? createRes.data.id : undefined);
              rec.payslipId = finalPayslipId;
            }
          }

          if (!finalPayslipId) {
            throw new Error('No Payslip ID available');
          }

          const pdfUrl = `${API_BASE_URL}/api/hrms/payroll/${finalPayslipId}/pdf`;
          const res = await fetch(pdfUrl);
          if (res.ok) {
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            const monthName = !isNaN(customMonth)
              ? new Date(customYear, customMonth - 1).toLocaleString('default', { month: 'short' })
              : rec.month;
            link.download = `Payslip_${rec.employeeName.replace(/\s+/g, '_')}_${monthName}_${customYear || rec.year}.pdf`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            
            rec.payslipGenerated = true;
            payslipsCount++;
          } else {
            rec.payslipGenerated = false;
            rec.error = rec.error ? `${rec.error}; PDF fetch failed` : 'Payslip PDF generation failed';
            payslipFailures++;
          }
        } catch (err: any) {
          console.error(`Error generating payslip PDF for ID ${rec.payslipId}:`, err);
          rec.payslipGenerated = false;
          rec.error = rec.error ? `${rec.error}; PDF error` : err.message || 'PDF error';
          payslipFailures++;
        }
      }

      setBatchRecords(updatedRecords);
      setSummaryStats(prev => ({
        ...prev,
        payslipsGenerated: prev.payslipsGenerated + payslipsCount,
        failedCount: prev.failedCount + payslipFailures
      }));

      setIsPayslipModalOpen(false);

      setSnackbar({
        open: true,
        message: `Payslips generated successfully for ${payslipsCount} selected employee(s)!`,
        severity: payslipFailures === 0 ? 'success' : 'warning'
      });
    } catch (error: any) {
      console.error('Error generating bulk payslips:', error);
      setSnackbar({ open: true, message: 'Error generating payslips.', severity: 'error' });
    } finally {
      setIsGeneratingPayslips(false);
    }
  };

  const handleViewPdf = (payslipId: number) => {
    window.open(`${API_BASE_URL}/api/hrms/payroll/${payslipId}/pdf`, '_blank');
  };

  const handleDownloadPdf = async (payslipId: number, empName: string) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/hrms/payroll/${payslipId}/pdf`);
      if (!res.ok) throw new Error('Failed to fetch PDF');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Payslip_${empName.replace(/\s+/g, '_')}_${payslipId}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (err) {
      console.error('Download error:', err);
      alert('Failed to download PDF.');
    }
  };

  const handleSingleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      setLoading(true);
      const [yearStr, monthStr] = payroll.month.split('-');
      const payslipPayload = {
        employee_id: payroll.employeeId,
        month: parseInt(monthStr, 10),
        year: parseInt(yearStr, 10),
        gross_salary: payroll.grossSalary,
        net_salary: payroll.netSalary,
        payroll_data: payroll,
      };

      if (isEdit && id) {
        await apiService.updatePayslip(parseInt(id), payslipPayload as any);
        setSnackbar({ open: true, message: 'Payslip updated successfully!', severity: 'success' });
      }
      setTimeout(() => navigate('/payslips'), 1500);
    } catch (error) {
      console.error('Error saving payroll:', error);
      setSnackbar({ open: true, message: 'Error saving payroll. Please try again.', severity: 'error' });
    } finally {
      setLoading(false);
    }
  };

  // Render Single-Employee Edit Form
  if (isEdit) {
    return (
      <Box>
        <Typography variant="h4" component="h1" sx={{ fontWeight: 'bold', mb: 1 }}>
          Edit Payroll
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Edit payroll record for employee.
        </Typography>
        <Paper elevation={2} sx={{ p: 3 }}>
          <form onSubmit={handleSingleSubmit}>
            <Grid container spacing={3}>
              <Grid size={12}>
                <Typography variant="h6" gutterBottom>
                  Basic Information
                </Typography>
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <FormControl fullWidth required>
                  <InputLabel id="payroll-employee-label" shrink>Employee</InputLabel>
                  <Select
                    labelId="payroll-employee-label"
                    value={payroll.employeeId || ''}
                    label="Employee"
                    disabled
                  >
                    {employees.map((employee) => (
                      <MenuItem key={employee.id} value={employee.id}>
                        {employee.firstName} {employee.lastName} ({employee.employeeId})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField
                  fullWidth
                  label="Month"
                  type="month"
                  required
                  value={payroll.month}
                  onChange={(e) => setPayroll({ ...payroll, month: e.target.value })}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <FormControl fullWidth>
                  <InputLabel id="payroll-status-label" shrink>Status</InputLabel>
                  <Select
                    labelId="payroll-status-label"
                    value={payroll.status}
                    label="Status"
                    onChange={(e) => setPayroll({ ...payroll, status: e.target.value as any })}
                  >
                    <MenuItem value="DRAFT">Draft</MenuItem>
                    <MenuItem value="PROCESSED">Processed</MenuItem>
                    <MenuItem value="PAID">Paid</MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              <Grid size={12}>
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, mt: 3 }}>
                  <Button variant="outlined" startIcon={<CancelIcon />} onClick={() => navigate('/payslips')}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="contained"
                    startIcon={<SaveIcon />}
                    disabled={loading}
                    sx={{
                      background: 'linear-gradient(135deg, #1e3c72 0%, #2a5298 100%)',
                      color: 'white',
                    }}
                  >
                    {loading ? 'Saving...' : 'Update Payroll'}
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </form>
        </Paper>
      </Box>
    );
  }

  // Render Bulk Payroll & Payslip Generation View
  return (
    <Box>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 'bold', mb: 0.5 }}>
            Bulk Payroll & Payslip Generation
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Generate bulk payroll and payslips for all active employees for the selected Date Range.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
          <Button
            variant="contained"
            color="primary"
            startIcon={<TableChartIcon />}
            onClick={() => navigate('/payroll/payment-sheet')}
            sx={{ fontWeight: 'bold' }}
          >
            View Payment Sheet
          </Button>
          <Button
            variant="outlined"
            color="secondary"
            onClick={() => navigate('/payslips')}
            sx={{ fontWeight: 'bold' }}
          >
            View Payslip History
          </Button>
        </Box>
      </Box>

      {/* Date Range Selection Controls */}
      <Paper elevation={2} sx={{ p: 3, mb: 4, borderRadius: 2 }}>
        <Typography variant="h6" gutterBottom sx={{ fontWeight: 'bold', color: 'primary.main', mb: 2 }}>
          Select Date Range for Bulk Processing
        </Typography>
        <Grid container spacing={3} alignItems="center">
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth
              label="From Date"
              type="date"
              required
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              InputLabelProps={{ shrink: true }}
              disabled={summaryStats.completed}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth
              label="To Date"
              type="date"
              required
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              InputLabelProps={{ shrink: true }}
              disabled={summaryStats.completed}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <FormControl fullWidth>
              <InputLabel id="bulk-status-label" shrink>Payroll Status</InputLabel>
              <Select
                labelId="bulk-status-label"
                value={bulkStatus}
                label="Payroll Status"
                onChange={(e) => setBulkStatus(e.target.value as any)}
                disabled={summaryStats.completed}
              >
                <MenuItem value="DRAFT">Draft</MenuItem>
                <MenuItem value="PROCESSED">Processed</MenuItem>
                <MenuItem value="PAID">Paid</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid size={12}>
            <Box sx={{ display: 'flex', justifyContent: 'flex-start', mt: 1 }}>
              <Button
                variant="contained"
                size="large"
                startIcon={isProcessing ? <CircularProgress size={20} color="inherit" /> : <PlayArrowIcon />}
                disabled={isProcessing || isGeneratingPayslips || summaryStats.completed}
                onClick={handleGenerateBulkPayroll}
                sx={{
                  px: 4,
                  py: 1.2,
                  fontWeight: 'bold',
                  fontSize: '1rem',
                  background: 'linear-gradient(135deg, #1e3c72 0%, #2a5298 100%)',
                  boxShadow: '0 4px 12px rgba(30, 60, 114, 0.25)',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #152954 0%, #1c3d75 100%)',
                    boxShadow: '0 6px 16px rgba(30, 60, 114, 0.4)',
                  }
                }}
              >
                {isProcessing ? 'Processing...' : 'Generate Payroll'}
              </Button>
              {summaryStats.completed && (
                <>
                  <Button
                    variant="outlined"
                    size="large"
                    onClick={() => {
                      setBatchRecords([]);
                      setSummaryStats({
                        totalEmployees: 0,
                        payrollGenerated: 0,
                        payslipsGenerated: 0,
                        failedCount: 0,
                        completed: false,
                      });
                    }}
                    sx={{
                      ml: 2,
                      px: 4,
                      py: 1.2,
                      fontWeight: 'bold',
                      fontSize: '1rem',
                    }}
                  >
                    Reset Selection
                  </Button>
                  <Button
                    variant="outlined"
                    color="secondary"
                    size="large"
                    onClick={() => navigate('/payslips')}
                    sx={{
                      ml: 2,
                      px: 4,
                      py: 1.2,
                      fontWeight: 'bold',
                      fontSize: '1rem',
                    }}
                  >
                    View Payslip History
                  </Button>
                  <Button
                    variant="contained"
                    color="primary"
                    size="large"
                    startIcon={<TableChartIcon />}
                    onClick={() => navigate('/payroll/payment-sheet')}
                    sx={{
                      ml: 2,
                      px: 3,
                      py: 1.2,
                      fontWeight: 'bold',
                      fontSize: '1rem',
                    }}
                  >
                    View Payment Sheet
                  </Button>
                </>
              )}
            </Box>
          </Grid>
        </Grid>

        {/* Progress Indicator */}
        {(isProcessing || isGeneratingPayslips) && (
          <Box sx={{ mt: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="body2" color="primary" fontWeight="bold">
                {progressText}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {progressPercent}%
              </Typography>
            </Box>
            <LinearProgress variant="determinate" value={progressPercent} sx={{ height: 8, borderRadius: 4 }} />
          </Box>
        )}
      </Paper>

      {/* Summary Cards & Banner */}
      {summaryStats.completed && (
        <Box sx={{ mb: 4 }}>
          <Alert severity={summaryStats.failedCount === 0 ? "success" : "warning"} icon={<CheckCircleIcon fontSize="inherit" />} sx={{ mb: 3, borderRadius: 2 }}>
            <Typography variant="h6" fontWeight="bold">
              Payroll Generated Successfully
            </Typography>
            <Typography variant="body2">
              Batch processing executed from <strong>{fromDate}</strong> to <strong>{toDate}</strong>.
            </Typography>
          </Alert>

          <Grid container spacing={3} sx={{ mb: 3 }}>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card sx={{ background: 'linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%)', border: '1px solid #90caf9' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight="bold" textTransform="uppercase">
                    Total Employees
                  </Typography>
                  <Typography variant="h4" fontWeight="bold" color="primary.main" sx={{ mt: 0.5 }}>
                    {summaryStats.totalEmployees}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card sx={{ background: 'linear-gradient(135deg, #e8f5e9 0%, #c8e6c9 100%)', border: '1px solid #a5d6a7' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight="bold" textTransform="uppercase">
                    Payroll Generated
                  </Typography>
                  <Typography variant="h4" fontWeight="bold" color="success.main" sx={{ mt: 0.5 }}>
                    {summaryStats.payrollGenerated}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card sx={{ background: 'linear-gradient(135deg, #f3e5f5 0%, #e1bee7 100%)', border: '1px solid #ce93d8' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight="bold" textTransform="uppercase">
                    Payslips Generated
                  </Typography>
                  <Typography variant="h4" fontWeight="bold" color="secondary.main" sx={{ mt: 0.5 }}>
                    {summaryStats.payslipsGenerated}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <Card sx={{ background: summaryStats.failedCount > 0 ? 'linear-gradient(135deg, #ffebee 0%, #ffcdd2 100%)' : '#fafafa', border: summaryStats.failedCount > 0 ? '1px solid #ef9a9a' : '1px solid #e0e0e0' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight="bold" textTransform="uppercase">
                    Failed
                  </Typography>
                  <Typography variant="h4" fontWeight="bold" color={summaryStats.failedCount > 0 ? "error.main" : "text.secondary"} sx={{ mt: 0.5 }}>
                    {summaryStats.failedCount}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Box>
      )}

      {/* Payroll Summary Table */}
      {batchRecords.length > 0 && (
        <Paper elevation={2} sx={{ p: 3, mb: 4, borderRadius: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 'bold', color: 'primary.main' }}>
                Payroll Summary Table ({batchRecords.length} Employees)
              </Typography>
              <Box sx={{ display: 'inline-flex', bgcolor: '#f0f4f8', p: 0.5, borderRadius: 1.5 }}>
                <Button
                  size="small"
                  variant={summaryViewMode === 'detailed' ? 'contained' : 'text'}
                  color="primary"
                  onClick={() => setSummaryViewMode('detailed')}
                  sx={{ textTransform: 'none', fontWeight: 'bold', fontSize: '0.8rem', py: 0.5 }}
                >
                  Full Wage Breakdown (Excel Format)
                </Button>
                <Button
                  size="small"
                  variant={summaryViewMode === 'compact' ? 'contained' : 'text'}
                  color="primary"
                  onClick={() => setSummaryViewMode('compact')}
                  sx={{ textTransform: 'none', fontWeight: 'bold', fontSize: '0.8rem', py: 0.5 }}
                >
                  Compact Summary
                </Button>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
              <Button
                variant="contained"
                startIcon={savingPaymentSheet ? <CircularProgress size={18} color="inherit" /> : paymentSheetSaved ? <CheckCircleIcon /> : <SaveIcon />}
                onClick={handleSavePaymentSheet}
                disabled={batchRecords.length === 0 || savingPaymentSheet}
                sx={{
                  borderRadius: 2,
                  px: 3,
                  fontWeight: 'bold',
                  background: paymentSheetSaved
                    ? 'linear-gradient(135deg, #2e7d32 0%, #388e3c 100%)'
                    : 'linear-gradient(135deg, #1976d2 0%, #1565c0 100%)',
                  boxShadow: '0 4px 12px rgba(25, 118, 210, 0.3)',
                  '&:hover': {
                    background: paymentSheetSaved
                      ? 'linear-gradient(135deg, #1b5e20 0%, #2e7d32 100%)'
                      : 'linear-gradient(135deg, #1565c0 0%, #0d47a1 100%)',
                  }
                }}
              >
                {savingPaymentSheet ? 'Saving...' : paymentSheetSaved ? 'Payment Sheet Saved' : 'Save Payment Sheet'}
              </Button>

              <Button
                variant="contained"
                color="primary"
                startIcon={<DownloadIcon />}
                onClick={handleExportExcel}
                disabled={batchRecords.length === 0}
                sx={{
                  borderRadius: 2,
                  px: 3,
                  fontWeight: 'bold',
                  background: 'linear-gradient(135deg, #107c41 0%, #1f8a4c 100%)',
                  boxShadow: '0 4px 12px rgba(16, 124, 65, 0.3)',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #0b5c30 0%, #15733e 100%)',
                  }
                }}
              >
                Export to Excel (34 Columns)
              </Button>
            </Box>
          </Box>

          <TableContainer sx={{ maxHeight: 600, border: '1px solid #e0e0e0', borderRadius: 1.5 }}>
            {summaryViewMode === 'compact' ? (
              <Table size="small" stickyHeader>
                <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
                  <TableRow>
                    <TableCell><strong>Employee ID</strong></TableCell>
                    <TableCell><strong>Employee Code</strong></TableCell>
                    <TableCell><strong>Employee Name</strong></TableCell>
                    <TableCell><strong>Department</strong></TableCell>
                    <TableCell><strong>Designation</strong></TableCell>
                    <TableCell align="center"><strong>Payable Days</strong></TableCell>
                    <TableCell align="center"><strong>Paid Days</strong></TableCell>
                    <TableCell align="right"><strong>Gross Salary</strong></TableCell>
                    <TableCell align="right"><strong>Total Deductions</strong></TableCell>
                    <TableCell align="right"><strong>Net Salary</strong></TableCell>
                    <TableCell align="center"><strong>Payroll Status</strong></TableCell>
                    <TableCell align="center"><strong>Actions</strong></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {batchRecords.map((row) => (
                    <TableRow key={row.employeeId} hover>
                      <TableCell>{row.employeeId}</TableCell>
                      <TableCell><strong>{row.employeeCode}</strong></TableCell>
                      <TableCell>{row.employeeName}</TableCell>
                      <TableCell>{row.department}</TableCell>
                      <TableCell>{row.designation}</TableCell>
                      <TableCell align="center">{row.workingDays}</TableCell>
                      <TableCell align="center">{row.presentDays}</TableCell>
                      <TableCell align="right">₹{row.grossSalary.toLocaleString('en-IN')}</TableCell>
                      <TableCell align="right" sx={{ color: 'error.main' }}>₹{row.totalDeductions.toLocaleString('en-IN')}</TableCell>
                      <TableCell align="right" sx={{ color: 'success.main', fontWeight: 'bold' }}>
                        ₹{row.netSalary.toLocaleString('en-IN')}
                      </TableCell>
                      <TableCell align="center">
                        <Chip
                          label={row.payrollStatus}
                          color={row.payrollStatus === 'FAILED' ? 'error' : row.payrollStatus === 'PROCESSED' ? 'primary' : 'success'}
                          size="small"
                          sx={{ fontWeight: 'bold' }}
                        />
                      </TableCell>
                      <TableCell align="center">
                        {row.payslipId ? (
                          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5 }}>
                            {row.payslipGenerated && (
                              <Chip label="Generated" color="success" size="small" icon={<CheckCircleIcon fontSize="small" />} sx={{ height: 20, fontSize: '0.65rem' }} />
                            )}
                            <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                              <Tooltip title="View Payslip PDF">
                                <IconButton color="info" size="small" onClick={() => handleViewPdf(row.payslipId!)}>
                                  <ViewIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Download Payslip PDF">
                                <IconButton color="success" size="small" onClick={() => handleDownloadPdf(row.payslipId!, row.employeeName)}>
                                  <DownloadIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </Box>
                          </Box>
                        ) : (
                          <Typography variant="caption" color="text.secondary">-</Typography>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <Table size="small" stickyHeader sx={{ minWidth: 2600 }}>
                {/* Tier 1: Category Super-headers */}
                <TableHead>
                  <TableRow>
                    <TableCell colSpan={5} sx={{ backgroundColor: '#e2e8f0', fontWeight: 'bold', textAlign: 'center', borderRight: '2px solid #cbd5e1' }}>
                      EMPLOYEE BASIC INFO
                    </TableCell>
                    <TableCell colSpan={7} sx={{ backgroundColor: '#dbeafe', color: '#1e40af', fontWeight: 'bold', textAlign: 'center', borderRight: '2px solid #93c5fd' }}>
                      RATE OF WAGES
                    </TableCell>
                    <TableCell colSpan={7} sx={{ backgroundColor: '#fce7f3', color: '#9d174d', fontWeight: 'bold', textAlign: 'center', borderRight: '2px solid #f9a8d4' }}>
                      EARNED WAGES
                    </TableCell>
                    <TableCell colSpan={7} sx={{ backgroundColor: '#fee2e2', color: '#991b1b', fontWeight: 'bold', textAlign: 'center', borderRight: '2px solid #fca5a5' }}>
                      DEDUCTIONS
                    </TableCell>
                    <TableCell sx={{ backgroundColor: '#fef08a', color: '#854d0e', fontWeight: 'bold', textAlign: 'center', borderRight: '2px solid #fde047' }}>
                      NET AMOUNT
                    </TableCell>
                    <TableCell colSpan={6} sx={{ backgroundColor: '#e0f2fe', color: '#0369a1', fontWeight: 'bold', textAlign: 'center', borderRight: '2px solid #7dd3fc' }}>
                      EMR CONTRIBUTION
                    </TableCell>
                    <TableCell sx={{ backgroundColor: '#dcfce7', color: '#166534', fontWeight: 'bold', textAlign: 'center' }}>
                      CTC
                    </TableCell>
                  </TableRow>

                  {/* Tier 2: Exact Column Sub-headers */}
                  <TableRow sx={{ backgroundColor: '#f8fafc' }}>
                    <TableCell sx={{ minWidth: 160, fontWeight: 'bold' }}>Employee Name</TableCell>
                    <TableCell sx={{ minWidth: 130, fontWeight: 'bold' }}>Employee ID</TableCell>
                    <TableCell sx={{ minWidth: 90, textAlign: 'center', fontWeight: 'bold' }}>ESIC</TableCell>
                    <TableCell sx={{ minWidth: 90, textAlign: 'center', fontWeight: 'bold' }}>Payable</TableCell>
                    <TableCell sx={{ minWidth: 80, textAlign: 'center', fontWeight: 'bold', borderRight: '2px solid #cbd5e1' }}>Paid</TableCell>

                    {/* Rate of Wages */}
                    <TableCell sx={{ minWidth: 100, textAlign: 'right', fontWeight: 'bold', bgcolor: '#eff6ff' }}>Basic</TableCell>
                    <TableCell sx={{ minWidth: 100, textAlign: 'right', fontWeight: 'bold', bgcolor: '#eff6ff' }}>HRA</TableCell>
                    <TableCell sx={{ minWidth: 100, textAlign: 'right', fontWeight: 'bold', bgcolor: '#eff6ff' }}>Other Allow</TableCell>
                    <TableCell sx={{ minWidth: 100, textAlign: 'right', fontWeight: 'bold', bgcolor: '#eff6ff' }}>Perf Bonus</TableCell>
                    <TableCell sx={{ minWidth: 110, textAlign: 'right', fontWeight: 'bold', bgcolor: '#eff6ff' }}>Leave Encash</TableCell>
                    <TableCell sx={{ minWidth: 100, textAlign: 'right', fontWeight: 'bold', bgcolor: '#eff6ff' }}>Adv Bonus</TableCell>
                    <TableCell sx={{ minWidth: 110, textAlign: 'right', fontWeight: 'bold', bgcolor: '#dbeafe', color: '#1e40af', borderRight: '2px solid #93c5fd' }}>Gross</TableCell>

                    {/* Earned Wages */}
                    <TableCell sx={{ minWidth: 100, textAlign: 'right', fontWeight: 'bold', bgcolor: '#fdf2f8' }}>Basic</TableCell>
                    <TableCell sx={{ minWidth: 100, textAlign: 'right', fontWeight: 'bold', bgcolor: '#fdf2f8' }}>HRA</TableCell>
                    <TableCell sx={{ minWidth: 100, textAlign: 'right', fontWeight: 'bold', bgcolor: '#fdf2f8' }}>Other Allow</TableCell>
                    <TableCell sx={{ minWidth: 100, textAlign: 'right', fontWeight: 'bold', bgcolor: '#fdf2f8' }}>Perf Bonus</TableCell>
                    <TableCell sx={{ minWidth: 110, textAlign: 'right', fontWeight: 'bold', bgcolor: '#fdf2f8' }}>Leave Encash</TableCell>
                    <TableCell sx={{ minWidth: 100, textAlign: 'right', fontWeight: 'bold', bgcolor: '#fdf2f8' }}>Adv Bonus</TableCell>
                    <TableCell sx={{ minWidth: 110, textAlign: 'right', fontWeight: 'bold', bgcolor: '#fce7f3', color: '#9d174d', borderRight: '2px solid #f9a8d4' }}>Gross</TableCell>

                    {/* Deductions */}
                    <TableCell sx={{ minWidth: 100, textAlign: 'right', fontWeight: 'bold', bgcolor: '#fef2f2' }}>PF 12%</TableCell>
                    <TableCell sx={{ minWidth: 90, textAlign: 'right', fontWeight: 'bold', bgcolor: '#fef2f2' }}>ESIC 0.75%</TableCell>
                    <TableCell sx={{ minWidth: 80, textAlign: 'right', fontWeight: 'bold', bgcolor: '#fef2f2' }}>P.Tax</TableCell>
                    <TableCell sx={{ minWidth: 80, textAlign: 'right', fontWeight: 'bold', bgcolor: '#fef2f2' }}>LWF EE</TableCell>
                    <TableCell sx={{ minWidth: 70, textAlign: 'right', fontWeight: 'bold', bgcolor: '#fef2f2' }}>TDS</TableCell>
                    <TableCell sx={{ minWidth: 80, textAlign: 'right', fontWeight: 'bold', bgcolor: '#fef2f2' }}>Covid</TableCell>
                    <TableCell sx={{ minWidth: 100, textAlign: 'right', fontWeight: 'bold', bgcolor: '#fee2e2', color: '#991b1b', borderRight: '2px solid #fca5a5' }}>Tot Dedn</TableCell>

                    {/* Net Amt */}
                    <TableCell sx={{ minWidth: 120, textAlign: 'right', fontWeight: 'bold', bgcolor: '#fef08a', color: '#854d0e', borderRight: '2px solid #fde047' }}>Net Amt</TableCell>

                    {/* EMR Contribution */}
                    <TableCell sx={{ minWidth: 100, textAlign: 'right', fontWeight: 'bold', bgcolor: '#f0f9ff' }}>EMR PF</TableCell>
                    <TableCell sx={{ minWidth: 90, textAlign: 'right', fontWeight: 'bold', bgcolor: '#f0f9ff' }}>PF Admin</TableCell>
                    <TableCell sx={{ minWidth: 90, textAlign: 'right', fontWeight: 'bold', bgcolor: '#f0f9ff' }}>EMR ESIC</TableCell>
                    <TableCell sx={{ minWidth: 80, textAlign: 'right', fontWeight: 'bold', bgcolor: '#f0f9ff' }}>EMR LWF</TableCell>
                    <TableCell sx={{ minWidth: 90, textAlign: 'right', fontWeight: 'bold', bgcolor: '#f0f9ff' }}>Gratuity</TableCell>
                    <TableCell sx={{ minWidth: 110, textAlign: 'right', fontWeight: 'bold', bgcolor: '#e0f2fe', color: '#0369a1', borderRight: '2px solid #7dd3fc' }}>Tot EMR</TableCell>

                    {/* CTC */}
                    <TableCell sx={{ minWidth: 120, textAlign: 'right', fontWeight: 'bold', bgcolor: '#dcfce7', color: '#166534' }}>CTC</TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {batchRecords.map((row) => {
                    const proBasic = row.basicSalary ?? 0;
                    const proHra = row.allowances?.hra ?? 0;
                    const proOther = row.allowances?.other ?? 0;
                    const proBonus = row.allowances?.transport ?? 0;
                    const proLeave = row.allowances?.medical ?? 0;
                    const proAdvance = row.allowances?.advanceBonus ?? 0;
                    const proGross = row.grossSalary ?? (proBasic + proHra + proOther + proBonus + proLeave + proAdvance);

                    const emyPf = row.deductions?.pf ?? 0;
                    const emyEsic = row.deductions?.esi ?? 0;
                    const pTax = row.deductions?.tax ?? 0;
                    const lwfEe = row.deductions?.other ?? 0;
                    const tds = row.deductions?.tds ?? 0;
                    const covid = row.deductions?.covidInsurance ?? 0;
                    const totDedn = row.totalDeductions ?? (emyPf + emyEsic + pTax + lwfEe + tds + covid);
                    const netAmt = row.netSalary ?? Math.max(0, proGross - totDedn);

                    const emrPf = row.emrPf ?? 0;
                    const pfAdmin = row.pfAdminCharges ?? 0;
                    const emrEsic = row.emrEsic ?? 0;
                    const emrLwf = row.emrLwf ?? 0;
                    const gratuity = row.emrGratuity ?? 0;
                    const totEmr = row.companyAdditionalCost ?? (emrPf + pfAdmin + emrEsic + emrLwf + gratuity);
                    const ctc = row.totalCtc ?? (proGross + totEmr);

                    return (
                      <TableRow key={row.employeeId} hover>
                        <TableCell sx={{ fontWeight: 'bold' }}>{row.employeeName}</TableCell>
                        <TableCell>{row.employeeCode}</TableCell>
                        <TableCell align="center">
                          <Chip label={row.esicCovered || 'No'} size="small" variant="outlined" color={row.esicCovered === 'Yes' ? 'primary' : 'default'} sx={{ height: 20, fontSize: '0.7rem' }} />
                        </TableCell>
                        <TableCell align="center">{row.workingDays}</TableCell>
                        <TableCell align="center" sx={{ borderRight: '2px solid #cbd5e1', fontWeight: 'bold' }}>{row.presentDays}</TableCell>

                        {/* Rate of Wages */}
                        <TableCell align="right">₹{(row.baseBasic ?? 0).toLocaleString('en-IN')}</TableCell>
                        <TableCell align="right">₹{(row.baseHra ?? 0).toLocaleString('en-IN')}</TableCell>
                        <TableCell align="right">₹{(row.baseOther ?? 0).toLocaleString('en-IN')}</TableCell>
                        <TableCell align="right">{row.baseBonus ? `₹${row.baseBonus.toLocaleString('en-IN')}` : '-'}</TableCell>
                        <TableCell align="right">{row.baseLeave ? `₹${row.baseLeave.toLocaleString('en-IN')}` : '-'}</TableCell>
                        <TableCell align="right">{row.baseAdvance ? `₹${row.baseAdvance.toLocaleString('en-IN')}` : '-'}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: '#f0f7ff', borderRight: '2px solid #93c5fd' }}>
                          ₹{(row.baseGrossSalary || ((row.baseBasic ?? 0) + (row.baseHra ?? 0) + (row.baseOther ?? 0) + (row.baseBonus ?? 0) + (row.baseLeave ?? 0) + (row.baseAdvance ?? 0))).toLocaleString('en-IN')}
                        </TableCell>

                        {/* Earned Wages */}
                        <TableCell align="right">₹{proBasic.toLocaleString('en-IN')}</TableCell>
                        <TableCell align="right">₹{proHra.toLocaleString('en-IN')}</TableCell>
                        <TableCell align="right">₹{proOther.toLocaleString('en-IN')}</TableCell>
                        <TableCell align="right">{proBonus ? `₹${proBonus.toLocaleString('en-IN')}` : '-'}</TableCell>
                        <TableCell align="right">{proLeave ? `₹${proLeave.toLocaleString('en-IN')}` : '-'}</TableCell>
                        <TableCell align="right">{proAdvance ? `₹${proAdvance.toLocaleString('en-IN')}` : '-'}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: '#fff1f2', borderRight: '2px solid #f9a8d4' }}>
                          ₹{proGross.toLocaleString('en-IN')}
                        </TableCell>

                        {/* Deductions */}
                        <TableCell align="right">₹{emyPf.toLocaleString('en-IN')}</TableCell>
                        <TableCell align="right">₹{emyEsic.toLocaleString('en-IN')}</TableCell>
                        <TableCell align="right">₹{pTax.toLocaleString('en-IN')}</TableCell>
                        <TableCell align="right">₹{lwfEe.toLocaleString('en-IN')}</TableCell>
                        <TableCell align="right">{tds ? `₹${tds.toLocaleString('en-IN')}` : '-'}</TableCell>
                        <TableCell align="right">{covid ? `₹${covid.toLocaleString('en-IN')}` : '-'}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 'bold', color: 'error.main', bgcolor: '#fef2f2', borderRight: '2px solid #fca5a5' }}>
                          ₹{totDedn.toLocaleString('en-IN')}
                        </TableCell>

                        {/* Net Amt */}
                        <TableCell align="right" sx={{ fontWeight: 'bold', color: '#854d0e', bgcolor: '#fef9c3', borderRight: '2px solid #fde047' }}>
                          ₹{netAmt.toLocaleString('en-IN')}
                        </TableCell>

                        {/* EMR Contribution */}
                        <TableCell align="right">₹{emrPf.toLocaleString('en-IN')}</TableCell>
                        <TableCell align="right">₹{pfAdmin.toLocaleString('en-IN')}</TableCell>
                        <TableCell align="right">₹{emrEsic.toLocaleString('en-IN')}</TableCell>
                        <TableCell align="right">₹{emrLwf.toLocaleString('en-IN')}</TableCell>
                        <TableCell align="right">₹{gratuity.toLocaleString('en-IN')}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 'bold', bgcolor: '#f0f9ff', borderRight: '2px solid #7dd3fc' }}>
                          ₹{totEmr.toLocaleString('en-IN')}
                        </TableCell>

                        {/* CTC */}
                        <TableCell align="right" sx={{ fontWeight: 'bold', color: 'success.dark', bgcolor: '#f0fdf4' }}>
                          ₹{ctc.toLocaleString('en-IN')}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </TableContainer>

          {/* Generate Payslip Button below table */}
          {summaryStats.payslipsGenerated === 0 && (
            <>
              <Divider sx={{ my: 3 }} />
              <Box sx={{ display: 'flex', justifyContent: 'flex-start' }}>
                <Button
                  variant="contained"
                  color="secondary"
                  size="large"
                  startIcon={isGeneratingPayslips ? <CircularProgress size={20} color="inherit" /> : <PictureAsPdfIcon />}
                  disabled={isProcessing || isGeneratingPayslips || batchRecords.length === 0}
                  onClick={handleOpenPayslipModal}
                  sx={{
                    px: 4,
                    py: 1.2,
                    fontWeight: 'bold',
                    fontSize: '1rem',
                    boxShadow: '0 4px 12px rgba(156, 39, 176, 0.25)',
                  }}
                >
                  {isGeneratingPayslips ? 'Generating Payslips...' : 'Generate Payslip'}
                </Button>
              </Box>
            </>
          )}
        </Paper>
      )}

      {/* Payslip Generation Selection Modal / Card */}
      <Dialog
        open={isPayslipModalOpen}
        onClose={() => !isGeneratingPayslips && setIsPayslipModalOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
            boxShadow: '0 20px 40px rgba(0,0,0,0.15)',
            overflow: 'hidden',
          },
        }}
      >
        {/* Header */}
        <DialogTitle
          sx={{
            background: 'linear-gradient(135deg, #1e3c72 0%, #2a5298 100%)',
            color: 'white',
            px: 3,
            py: 2.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <PictureAsPdfIcon sx={{ fontSize: 28, color: '#f472b6' }} />
            <Box>
              <Typography variant="h6" fontWeight="bold" sx={{ color: 'white', lineHeight: 1.2 }}>
                Generate Payslips
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)' }}>
                Select employees and payout month to generate and download PDF payslips
              </Typography>
            </Box>
          </Box>
          <IconButton
            onClick={() => !isGeneratingPayslips && setIsPayslipModalOpen(false)}
            sx={{ color: 'white', '&:hover': { bgcolor: 'rgba(255,255,255,0.1)' } }}
            disabled={isGeneratingPayslips}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ p: 3, bgcolor: '#f8fafc' }}>
          {/* Controls Bar */}
          <Paper
            elevation={0}
            sx={{
              p: 2.5,
              mb: 2.5,
              borderRadius: 2,
              bgcolor: '#ffffff',
              border: '1px solid #e2e8f0',
            }}
          >
            <Grid container spacing={2} alignItems="center">
              {/* Date of Selection */}
              <Grid size={{ xs: 12, sm: 5 }}>
                <TextField
                  fullWidth
                  label="Select Payout Month / Date"
                  type="month"
                  size="small"
                  value={payslipSelectionDate}
                  onChange={(e) => setPayslipSelectionDate(e.target.value)}
                  InputLabelProps={{ shrink: true }}
                  disabled={isGeneratingPayslips}
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <CalendarMonthIcon color="primary" fontSize="small" />
                        </InputAdornment>
                      ),
                    },
                  }}
                />
              </Grid>

              {/* Employee Search Box */}
              <Grid size={{ xs: 12, sm: 7 }}>
                <TextField
                  fullWidth
                  size="small"
                  placeholder="Search by name, ID or department..."
                  value={empSearchQuery}
                  onChange={(e) => setEmpSearchQuery(e.target.value)}
                  disabled={isGeneratingPayslips}
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <SearchIcon color="action" fontSize="small" />
                        </InputAdornment>
                      ),
                    },
                  }}
                />
              </Grid>
            </Grid>
          </Paper>

          {/* Master Checkbox & Selection Summary Card */}
          <Card
            elevation={0}
            sx={{
              mb: 2,
              borderRadius: 2,
              border: '1px solid #e2e8f0',
              bgcolor: '#ffffff',
            }}
          >
            <Box
              sx={{
                px: 2,
                py: 1.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 1,
                bgcolor: '#f1f5f9',
                borderBottom: '1px solid #e2e8f0',
              }}
            >
              {(() => {
                const validRecords = batchRecords.filter(r => r.payrollStatus !== 'FAILED');
                const isAllSelected = validRecords.length > 0 && selectedEmployeeIds.length === validRecords.length;
                const isIndeterminate = selectedEmployeeIds.length > 0 && selectedEmployeeIds.length < validRecords.length;

                return (
                  <>
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={isAllSelected}
                          indeterminate={isIndeterminate}
                          onChange={(e) => handleToggleSelectAll(e.target.checked)}
                          disabled={isGeneratingPayslips || validRecords.length === 0}
                          color="primary"
                        />
                      }
                      label={
                        <Typography variant="subtitle2" fontWeight="bold" sx={{ color: '#1e293b' }}>
                          Select All / Uncheck All
                        </Typography>
                      }
                    />
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Chip
                        icon={<PeopleIcon />}
                        label={`${selectedEmployeeIds.length} of ${validRecords.length} Selected`}
                        color={selectedEmployeeIds.length > 0 ? 'primary' : 'default'}
                        variant={selectedEmployeeIds.length > 0 ? 'filled' : 'outlined'}
                        size="small"
                        sx={{ fontWeight: 'bold' }}
                      />
                    </Box>
                  </>
                );
              })()}
            </Box>

            {/* Employee List Table */}
            <TableContainer sx={{ maxHeight: 320 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell padding="checkbox" sx={{ bgcolor: '#f8fafc', fontWeight: 'bold' }}>
                      Select
                    </TableCell>
                    <TableCell sx={{ bgcolor: '#f8fafc', fontWeight: 'bold' }}>Employee Name & Code</TableCell>
                    <TableCell sx={{ bgcolor: '#f8fafc', fontWeight: 'bold' }}>Department / Role</TableCell>
                    <TableCell align="right" sx={{ bgcolor: '#f8fafc', fontWeight: 'bold' }}>Net Salary</TableCell>
                    <TableCell align="center" sx={{ bgcolor: '#f8fafc', fontWeight: 'bold' }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(() => {
                    const validRecords = batchRecords.filter(r => r.payrollStatus !== 'FAILED');
                    const filteredRecords = validRecords.filter(r => {
                      if (!empSearchQuery) return true;
                      const q = empSearchQuery.toLowerCase();
                      return (
                        (r.employeeName && r.employeeName.toLowerCase().includes(q)) ||
                        (r.employeeCode && r.employeeCode.toLowerCase().includes(q)) ||
                        (r.department && r.department.toLowerCase().includes(q)) ||
                        (r.designation && r.designation.toLowerCase().includes(q))
                      );
                    });

                    if (filteredRecords.length === 0) {
                      return (
                        <TableRow>
                          <TableCell colSpan={5} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                            No employees match your search.
                          </TableCell>
                        </TableRow>
                      );
                    }

                    return filteredRecords.map((record) => {
                      const isSelected = selectedEmployeeIds.includes(record.employeeId);
                      return (
                        <TableRow
                          key={record.employeeId}
                          hover
                          onClick={() => !isGeneratingPayslips && handleToggleEmployee(record.employeeId)}
                          sx={{
                            cursor: isGeneratingPayslips ? 'default' : 'pointer',
                            bgcolor: isSelected ? 'rgba(30, 60, 114, 0.04)' : 'inherit',
                          }}
                        >
                          <TableCell padding="checkbox">
                            <Checkbox
                              checked={isSelected}
                              disabled={isGeneratingPayslips}
                              color="primary"
                            />
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" fontWeight="bold" sx={{ color: '#0f172a' }}>
                              {record.employeeName}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {record.employeeCode}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" color="text.primary">
                              {record.designation || 'N/A'}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {record.department || 'N/A'}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">
                            <Typography variant="body2" fontWeight="bold" sx={{ color: '#059669' }}>
                              ₹{record.netSalary ? record.netSalary.toLocaleString('en-IN') : '0'}
                            </Typography>
                          </TableCell>
                          <TableCell align="center">
                            {record.payslipGenerated ? (
                              <Chip label="Generated" color="success" size="small" variant="outlined" />
                            ) : (
                              <Chip label="Ready" color="info" size="small" variant="outlined" />
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    });
                  })()}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>

          {/* Progress Indicator inside Modal */}
          {isGeneratingPayslips && (
            <Box sx={{ mt: 2 }}>
              <Typography variant="body2" sx={{ mb: 1, fontWeight: 'medium', color: 'primary.main' }}>
                {progressText || 'Generating Payslips...'}
              </Typography>
              <LinearProgress color="secondary" sx={{ height: 8, borderRadius: 4 }} />
            </Box>
          )}
        </DialogContent>

        {/* Modal Action Buttons: Cancel and Proceed */}
        <DialogActions sx={{ px: 3, py: 2, bgcolor: '#f1f5f9', borderTop: '1px solid #e2e8f0', gap: 1 }}>
          <Button
            variant="outlined"
            color="inherit"
            startIcon={<CancelIcon />}
            onClick={() => setIsPayslipModalOpen(false)}
            disabled={isGeneratingPayslips}
            sx={{ fontWeight: 'bold', px: 3 }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color="primary"
            startIcon={isGeneratingPayslips ? <CircularProgress size={18} color="inherit" /> : <PictureAsPdfIcon />}
            onClick={handleProceedGeneratePayslips}
            disabled={isGeneratingPayslips || selectedEmployeeIds.length === 0}
            sx={{
              fontWeight: 'bold',
              px: 4,
              py: 1,
              background: 'linear-gradient(135deg, #1e3c72 0%, #2a5298 100%)',
              boxShadow: '0 4px 12px rgba(30, 60, 114, 0.25)',
              '&:hover': {
                background: 'linear-gradient(135deg, #152954 0%, #1c3d75 100%)',
              },
            }}
          >
            {isGeneratingPayslips ? 'Processing Payslips...' : `Proceed (${selectedEmployeeIds.length})`}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Failed Employees Summary Log (if any) */}
      {batchRecords.filter(r => r.payrollStatus === 'FAILED' || r.error).length > 0 && (
        <Alert severity="error" icon={<ErrorIcon fontSize="inherit" />} sx={{ mb: 4, borderRadius: 2 }}>
          <Typography variant="subtitle1" fontWeight="bold">
            Failed Employees Summary
          </Typography>
          {batchRecords.filter(r => r.payrollStatus === 'FAILED' || r.error).map(r => (
            <Typography key={r.employeeId} variant="body2">
              • <strong>{r.employeeName}</strong> ({r.employeeCode}): {r.error || 'Failed during processing'}
            </Typography>
          ))}
        </Alert>
      )}

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          severity={snackbar.severity}
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          variant="filled"
          sx={{ whiteSpace: 'pre-line', borderRadius: 2 }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default PayrollForm;
