// @ts-nocheck
import React, { useState, useEffect, useMemo } from 'react';
import {
    Box,
    Typography,
    Paper,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    IconButton,
    Tooltip,
    TextField,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Grid,
    Button,
    Chip,
    Avatar,
    InputAdornment,
} from '@mui/material';
import {
    Visibility as ViewIcon,
    Download as DownloadIcon,
    FilterList as FilterIcon,
    Clear as ClearIcon,
    ReceiptLong as ReceiptIcon,
    DateRange as DateRangeIcon,
} from '@mui/icons-material';
import { apiService, Payslip, API_BASE_URL } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

const monthsList = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' },
];

const MyPayslips: React.FC = () => {
    const { user } = useAuth();
    const [payslips, setPayslips] = useState<Payslip[]>([]);
    const [loading, setLoading] = useState(true);

    const [selectedMonth, setSelectedMonth] = useState<string | number>('ALL');
    const [selectedYear, setSelectedYear] = useState<string | number>('ALL');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [activePreset, setActivePreset] = useState<string | null>(null);

    useEffect(() => {
        if (user && user.employeeId) {
            fetchData(Number(user.employeeId));
        }
    }, [user]);

    const fetchData = async (employeeId: number) => {
        try {
            setLoading(true);
            const res = await apiService.getPayslipsByEmployee(employeeId);
            if (res.success && res.data) {
                setPayslips(res.data);
            }
        } catch (error) {
            console.error('Error fetching payslips:', error);
        } finally {
            setLoading(false);
        }
    };

    const getMonthName = (month: number) => {
        return monthsList.find(m => m.value === Number(month))?.label || `Month ${month}`;
    };

    const availableYears = useMemo(() => {
        const yearSet = new Set<number>();
        const currentYear = new Date().getFullYear();
        yearSet.add(currentYear);
        yearSet.add(currentYear - 1);
        payslips.forEach(p => {
            if (p.year) yearSet.add(Number(p.year));
        });
        return Array.from(yearSet).sort((a, b) => b - a);
    }, [payslips]);

    const applyPreset = (preset: string) => {
        const now = new Date();
        const curYear = now.getFullYear();
        const curMonth = now.getMonth() + 1;

        setActivePreset(preset);
        setSelectedMonth('ALL');
        setSelectedYear('ALL');

        if (preset === 'THIS_MONTH') {
            const start = `${curYear}-${String(curMonth).padStart(2, '0')}-01`;
            const endDays = new Date(curYear, curMonth, 0).getDate();
            const end = `${curYear}-${String(curMonth).padStart(2, '0')}-${String(endDays).padStart(2, '0')}`;
            setStartDate(start);
            setEndDate(end);
        } else if (preset === 'LAST_3_MONTHS') {
            const startMonthDate = new Date(curYear, curMonth - 3, 1);
            const start = `${startMonthDate.getFullYear()}-${String(startMonthDate.getMonth() + 1).padStart(2, '0')}-01`;
            const endDays = new Date(curYear, curMonth, 0).getDate();
            const end = `${curYear}-${String(curMonth).padStart(2, '0')}-${String(endDays).padStart(2, '0')}`;
            setStartDate(start);
            setEndDate(end);
        } else if (preset === 'LAST_6_MONTHS') {
            const startMonthDate = new Date(curYear, curMonth - 6, 1);
            const start = `${startMonthDate.getFullYear()}-${String(startMonthDate.getMonth() + 1).padStart(2, '0')}-01`;
            const endDays = new Date(curYear, curMonth, 0).getDate();
            const end = `${curYear}-${String(curMonth).padStart(2, '0')}-${String(endDays).padStart(2, '0')}`;
            setStartDate(start);
            setEndDate(end);
        } else if (preset === 'THIS_YEAR') {
            setStartDate(`${curYear}-01-01`);
            setEndDate(`${curYear}-12-31`);
        } else if (preset === 'LAST_YEAR') {
            setStartDate(`${curYear - 1}-01-01`);
            setEndDate(`${curYear - 1}-12-31`);
        }
    };

    const filteredPayslips = useMemo(() => {
        return payslips.filter(p => {
            const matchesMonth = selectedMonth === 'ALL' || Number(p.month) === Number(selectedMonth);
            const matchesYear = selectedYear === 'ALL' || Number(p.year) === Number(selectedYear);

            let matchesDateRange = true;
            if (startDate || endDate) {
                const payslipYear = Number(p.year);
                const payslipMonth = Number(p.month);
                const lastDayOfMonth = new Date(payslipYear, payslipMonth, 0).getDate();
                const payslipStart = `${payslipYear}-${String(payslipMonth).padStart(2, '0')}-01`;
                const payslipEnd = `${payslipYear}-${String(payslipMonth).padStart(2, '0')}-${String(lastDayOfMonth).padStart(2, '0')}`;

                if (startDate && payslipEnd < startDate) {
                    matchesDateRange = false;
                }
                if (endDate && payslipStart > endDate) {
                    matchesDateRange = false;
                }
            }

            return matchesMonth && matchesYear && matchesDateRange;
        });
    }, [payslips, selectedMonth, selectedYear, startDate, endDate]);

    const hasActiveFilters = selectedMonth !== 'ALL' || selectedYear !== 'ALL' || startDate || endDate;

    const handleClearFilters = () => {
        setSelectedMonth('ALL');
        setSelectedYear('ALL');
        setStartDate('');
        setEndDate('');
        setActivePreset(null);
    };

    const handleView = (payslipId: number) => {
        window.open(`${API_BASE_URL}/api/hrms/payroll/${payslipId}/pdf`, '_blank');
    };

    const handleDownload = async (payslipId: number, month: number, year: number) => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/hrms/payroll/${payslipId}/pdf`);
            if (!response.ok) throw new Error('Network response was not ok');
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `My_Payslip_${month}_${year}.pdf`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            a.remove();
        } catch (error) {
            console.error('Error downloading PDF:', error);
            alert('Failed to download PDF. Please try again.');
        }
    };

    return (
        <Box sx={{ pb: 4 }}>
            <Box sx={{ mb: 3 }}>
                <Typography variant="h4" component="h1" sx={{ fontWeight: 'bold', color: '#0f172a', mb: 0.5 }}>
                    My Payslips
                </Typography>
                <Typography variant="body2" color="text.secondary">
                    View and download your monthly salary slips and payment history.
                </Typography>
            </Box>

            {/* Filter Bar with Date Range */}
            <Paper
                elevation={0}
                sx={{
                    p: 2.5,
                    mb: 3,
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#ffffff',
                }}
            >
                {/* Presets */}
                <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 700, textTransform: 'uppercase', mr: 0.5 }}>
                        Presets:
                    </Typography>
                    {[
                        { key: 'THIS_MONTH', label: 'This Month' },
                        { key: 'LAST_3_MONTHS', label: 'Last 3 Months' },
                        { key: 'LAST_6_MONTHS', label: 'Last 6 Months' },
                        { key: 'THIS_YEAR', label: 'This Year' },
                        { key: 'LAST_YEAR', label: 'Last Year' },
                    ].map((preset) => (
                        <Chip
                            key={preset.key}
                            label={preset.label}
                            size="small"
                            clickable
                            onClick={() => applyPreset(preset.key)}
                            color={activePreset === preset.key ? 'primary' : 'default'}
                            variant={activePreset === preset.key ? 'filled' : 'outlined'}
                            sx={{ fontWeight: activePreset === preset.key ? 700 : 500, fontSize: '0.75rem' }}
                        />
                    ))}

                    {hasActiveFilters && (
                        <Button
                            size="small"
                            variant="text"
                            color="error"
                            startIcon={<ClearIcon />}
                            onClick={handleClearFilters}
                            sx={{ ml: 'auto', textTransform: 'none', fontWeight: 600 }}
                        >
                            Reset
                        </Button>
                    )}
                </Box>

                <Grid container spacing={2} alignItems="center">
                    {/* From Date */}
                    <Grid item xs={12} sm={6} md={3}>
                        <TextField
                            fullWidth
                            size="small"
                            type="date"
                            label="From Date"
                            value={startDate}
                            onChange={(e) => {
                                setStartDate(e.target.value);
                                setActivePreset(null);
                            }}
                            InputLabelProps={{ shrink: true }}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <DateRangeIcon sx={{ color: '#94a3b8', fontSize: 18 }} />
                                    </InputAdornment>
                                ),
                            }}
                        />
                    </Grid>

                    {/* To Date */}
                    <Grid item xs={12} sm={6} md={3}>
                        <TextField
                            fullWidth
                            size="small"
                            type="date"
                            label="To Date"
                            value={endDate}
                            onChange={(e) => {
                                setEndDate(e.target.value);
                                setActivePreset(null);
                            }}
                            InputLabelProps={{ shrink: true }}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <DateRangeIcon sx={{ color: '#94a3b8', fontSize: 18 }} />
                                    </InputAdornment>
                                ),
                            }}
                        />
                    </Grid>

                    {/* Month */}
                    <Grid item xs={12} sm={6} md={3}>
                        <FormControl fullWidth size="small">
                            <InputLabel id="my-month-filter">Month</InputLabel>
                            <Select
                                labelId="my-month-filter"
                                label="Month"
                                value={selectedMonth}
                                onChange={(e) => {
                                    setSelectedMonth(e.target.value);
                                    setActivePreset(null);
                                }}
                            >
                                <MenuItem value="ALL">All Months</MenuItem>
                                {monthsList.map((m) => (
                                    <MenuItem key={m.value} value={m.value}>
                                        {m.label}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>

                    {/* Year */}
                    <Grid item xs={12} sm={6} md={3}>
                        <FormControl fullWidth size="small">
                            <InputLabel id="my-year-filter">Year</InputLabel>
                            <Select
                                labelId="my-year-filter"
                                label="Year"
                                value={selectedYear}
                                onChange={(e) => {
                                    setSelectedYear(e.target.value);
                                    setActivePreset(null);
                                }}
                            >
                                <MenuItem value="ALL">All Years</MenuItem>
                                {availableYears.map((yr) => (
                                    <MenuItem key={yr} value={yr}>
                                        {yr}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>
                </Grid>
            </Paper>

            <TableContainer
                component={Paper}
                elevation={0}
                sx={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    overflow: 'hidden',
                }}
            >
                <Table>
                    <TableHead sx={{ backgroundColor: '#f8fafc' }}>
                        <TableRow>
                            <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Month / Year</TableCell>
                            <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Gross Salary</TableCell>
                            <TableCell sx={{ fontWeight: 700, color: '#475569' }}>Net Salary</TableCell>
                            <TableCell align="center" sx={{ fontWeight: 700, color: '#475569' }}>Actions</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {loading ? (
                            <TableRow>
                                <TableCell colSpan={4} align="center" sx={{ py: 6, color: '#64748b' }}>
                                    Loading your payslips...
                                </TableCell>
                            </TableRow>
                        ) : filteredPayslips.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={4} align="center" sx={{ py: 8 }}>
                                    <Box sx={{ textAlign: 'center' }}>
                                        <Avatar sx={{ width: 48, height: 48, backgroundColor: '#f1f5f9', color: '#64748b', mx: 'auto', mb: 1.5 }}>
                                            <ReceiptIcon fontSize="medium" />
                                        </Avatar>
                                        <Typography variant="subtitle1" sx={{ fontWeight: 600, color: '#1e293b' }}>
                                            No payslips found
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                                            {hasActiveFilters ? 'No payslips match the selected period/date range.' : 'No payslips have been generated for your account yet.'}
                                        </Typography>
                                    </Box>
                                </TableCell>
                            </TableRow>
                        ) : (
                            filteredPayslips.map((payslip) => (
                                <TableRow key={payslip.id} hover sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                                    <TableCell>
                                        <Chip
                                            label={`${getMonthName(payslip.month)} ${payslip.year}`}
                                            size="small"
                                            sx={{
                                                backgroundColor: '#f8fafc',
                                                border: '1px solid #e2e8f0',
                                                fontWeight: 600,
                                                fontSize: '0.8rem',
                                                color: '#334155',
                                            }}
                                        />
                                    </TableCell>
                                    <TableCell sx={{ fontWeight: 600, color: '#475569' }}>
                                        ₹{Number(payslip.gross_salary || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </TableCell>
                                    <TableCell sx={{ color: '#0284c7', fontWeight: 700, fontSize: '0.95rem' }}>
                                        ₹{Number(payslip.net_salary || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </TableCell>
                                    <TableCell align="center">
                                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
                                            <Tooltip title="View Payslip">
                                                <IconButton
                                                    size="small"
                                                    sx={{ color: '#0284c7', '&:hover': { backgroundColor: '#e0f2fe' } }}
                                                    onClick={() => handleView(payslip.id!)}
                                                >
                                                    <ViewIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                            <Tooltip title="Download Payslip">
                                                <IconButton
                                                    size="small"
                                                    sx={{ color: '#16a34a', '&:hover': { backgroundColor: '#dcfce7' } }}
                                                    onClick={() => handleDownload(payslip.id!, payslip.month, payslip.year)}
                                                >
                                                    <DownloadIcon fontSize="small" />
                                                </IconButton>
                                            </Tooltip>
                                        </Box>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </TableContainer>
        </Box>
    );
};

export default MyPayslips;
