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
    Button,
    IconButton,
    Tooltip,
    TextField,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    InputAdornment,
    Grid,
    Card,
    CardContent,
    Chip,
    Avatar,
    TablePagination,
    Divider,
    alpha,
    ButtonGroup,
} from '@mui/material';
import {
    Add as AddIcon,
    Edit as EditIcon,
    Visibility as ViewIcon,
    Download as DownloadIcon,
    Delete as DeleteIcon,
    Search as SearchIcon,
    Clear as ClearIcon,
    FilterList as FilterIcon,
    ReceiptLong as ReceiptIcon,
    AccountBalanceWallet as WalletIcon,
    People as PeopleIcon,
    DateRange as DateRangeIcon,
    CalendarMonth as CalendarIcon,
} from '@mui/icons-material';
import { useNavigate } from '@hrms/router';
import { apiService, Payslip, Employee, API_BASE_URL } from '../../services/api';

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

const PayslipList: React.FC = () => {
    const navigate = useNavigate();
    const [payslips, setPayslips] = useState<Payslip[]>([]);
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [loading, setLoading] = useState(true);

    // Filter States
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedMonth, setSelectedMonth] = useState<string | number>('ALL');
    const [selectedYear, setSelectedYear] = useState<string | number>('ALL');
    const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | number>('ALL');
    
    // Date Range States
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [activePreset, setActivePreset] = useState<string | null>(null);

    // Pagination
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            const [payslipRes, empRes] = await Promise.all([
                apiService.getPayslips(),
                apiService.getEmployees(0, 500)
            ]);

            if (payslipRes.success && payslipRes.data) {
                setPayslips(payslipRes.data);
            }

            if (empRes.success && empRes.data?.content) {
                setEmployees(empRes.data.content);
            }
        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    };

    const getEmployee = (employeeId: number) => {
        return employees.find(e => e.id === employeeId);
    };

    const getEmployeeName = (employeeId: number) => {
        const emp = getEmployee(employeeId);
        return emp ? `${emp.firstName} ${emp.lastName}` : `Employee #${employeeId}`;
    };

    const getMonthName = (month: number) => {
        return monthsList.find(m => m.value === Number(month))?.label || `Month ${month}`;
    };

    // Extract available years dynamically from dataset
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

    // Quick Date Range Presets
    const applyPreset = (preset: string) => {
        const now = new Date();
        const curYear = now.getFullYear();
        const curMonth = now.getMonth() + 1; // 1-12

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
        setPage(0);
    };

    // Filtered Payslips
    const filteredPayslips = useMemo(() => {
        return payslips.filter(p => {
            const emp = getEmployee(p.employee_id);
            const empName = emp ? `${emp.firstName} ${emp.lastName}`.toLowerCase() : '';
            const empCode = emp?.employeeId ? String(emp.employeeId).toLowerCase() : '';
            const query = searchTerm.toLowerCase().trim();

            // Search text match
            const matchesSearch = !query ||
                empName.includes(query) ||
                empCode.includes(query) ||
                String(p.id).includes(query);

            // Month match (if manual month filter selected)
            const matchesMonth = selectedMonth === 'ALL' || Number(p.month) === Number(selectedMonth);

            // Year match (if manual year filter selected)
            const matchesYear = selectedYear === 'ALL' || Number(p.year) === Number(selectedYear);

            // Employee match
            const matchesEmployee = selectedEmployeeId === 'ALL' || Number(p.employee_id) === Number(selectedEmployeeId);

            // Date range match (comparing payslip month & year against start/end dates)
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

            return matchesSearch && matchesMonth && matchesYear && matchesEmployee && matchesDateRange;
        });
    }, [payslips, employees, searchTerm, selectedMonth, selectedYear, selectedEmployeeId, startDate, endDate]);

    // Summary Statistics
    const summaryStats = useMemo(() => {
        const totalGross = filteredPayslips.reduce((acc, p) => acc + (Number(p.gross_salary) || 0), 0);
        const totalNet = filteredPayslips.reduce((acc, p) => acc + (Number(p.net_salary) || 0), 0);
        return {
            count: filteredPayslips.length,
            totalGross,
            totalNet,
        };
    }, [filteredPayslips]);

    const handleClearFilters = () => {
        setSearchTerm('');
        setSelectedMonth('ALL');
        setSelectedYear('ALL');
        setSelectedEmployeeId('ALL');
        setStartDate('');
        setEndDate('');
        setActivePreset(null);
        setPage(0);
    };

    const hasActiveFilters = Boolean(
        searchTerm ||
        selectedMonth !== 'ALL' ||
        selectedYear !== 'ALL' ||
        selectedEmployeeId !== 'ALL' ||
        startDate ||
        endDate
    );

    const handleView = (payslipId: number) => {
        window.open(`${API_BASE_URL}/api/hrms/payroll/${payslipId}/pdf`, '_blank');
    };

    const handleDownload = async (payslipId: number, employeeId: number, month: number, year: number) => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/hrms/payroll/${payslipId}/pdf`);
            if (!response.ok) throw new Error('Network response was not ok');
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            const empName = getEmployeeName(employeeId);
            a.download = `Payslip_${empName.replace(/\s+/g, '_')}_${month}_${year}.pdf`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            a.remove();
        } catch (error) {
            console.error('Error downloading PDF:', error);
            alert('Failed to download PDF. Please try again.');
        }
    };

    const handleDelete = async (payslipId: number) => {
        if (window.confirm('Are you sure you want to delete this payslip record?')) {
            try {
                await apiService.deletePayslip(payslipId);
                fetchData();
            } catch (error) {
                console.error('Error deleting payslip:', error);
                alert('Failed to delete payslip. Please try again.');
            }
        }
    };

    return (
        <Box sx={{ pb: 4 }}>
            {/* Header */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 3 }}>
                <Box>
                    <Typography variant="h4" component="h1" sx={{ fontWeight: 'bold', color: '#0f172a', mb: 0.5 }}>
                        Payslip Management
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        View, search, filter by date range, and manage employee payslips and payment history.
                    </Typography>
                </Box>
                <Button
                    variant="contained"
                    color="primary"
                    startIcon={<AddIcon />}
                    onClick={() => navigate('/payroll')}
                    sx={{
                        borderRadius: '8px',
                        py: 1,
                        px: 2.5,
                        fontWeight: 600,
                        textTransform: 'none',
                        background: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)',
                        boxShadow: '0 4px 12px rgba(79, 70, 229, 0.3)',
                    }}
                >
                    Generate Payslip
                </Button>
            </Box>

            {/* Quick KPI Summary Cards */}
            <Grid container spacing={2.5} sx={{ mb: 3 }}>
                <Grid item xs={12} sm={4}>
                    <Card sx={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
                        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <Box>
                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                        Total Payslips
                                    </Typography>
                                    <Typography variant="h5" sx={{ fontWeight: 800, color: '#0f172a', mt: 0.5 }}>
                                        {summaryStats.count} {hasActiveFilters && <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 500 }}>of {payslips.length}</span>}
                                    </Typography>
                                </Box>
                                <Avatar sx={{ backgroundColor: '#e0e7ff', color: '#4f46e5', width: 44, height: 44 }}>
                                    <ReceiptIcon />
                                </Avatar>
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>

                <Grid item xs={12} sm={4}>
                    <Card sx={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
                        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <Box>
                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                        Total Gross Salary
                                    </Typography>
                                    <Typography variant="h5" sx={{ fontWeight: 800, color: '#0f172a', mt: 0.5 }}>
                                        ₹{summaryStats.totalGross.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                    </Typography>
                                </Box>
                                <Avatar sx={{ backgroundColor: '#f1f5f9', color: '#475569', width: 44, height: 44 }}>
                                    <PeopleIcon />
                                </Avatar>
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>

                <Grid item xs={12} sm={4}>
                    <Card sx={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
                        <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <Box>
                                    <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                        Total Net Disbursed
                                    </Typography>
                                    <Typography variant="h5" sx={{ fontWeight: 800, color: '#16a34a', mt: 0.5 }}>
                                        ₹{summaryStats.totalNet.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                    </Typography>
                                </Box>
                                <Avatar sx={{ backgroundColor: '#dcfce7', color: '#16a34a', width: 44, height: 44 }}>
                                    <WalletIcon />
                                </Avatar>
                            </Box>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            {/* Filter Toolbar Card with Date Range */}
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
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, flexWrap: 'wrap', gap: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <FilterIcon sx={{ color: '#4f46e5', fontSize: 20 }} />
                        <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#1e293b' }}>
                            Filter & Date Range Options
                        </Typography>
                        {hasActiveFilters && (
                            <Chip
                                label="Filtered"
                                size="small"
                                color="primary"
                                sx={{ height: 20, fontSize: '0.7rem', fontWeight: 'bold' }}
                            />
                        )}
                    </Box>

                    {hasActiveFilters && (
                        <Button
                            size="small"
                            variant="text"
                            color="error"
                            startIcon={<ClearIcon />}
                            onClick={handleClearFilters}
                            sx={{ textTransform: 'none', fontWeight: 600 }}
                        >
                            Reset All Filters
                        </Button>
                    )}
                </Box>

                {/* Quick Date Range Presets */}
                <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2.5 }}>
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
                            sx={{
                                fontWeight: activePreset === preset.key ? 700 : 500,
                                fontSize: '0.75rem',
                                '&:hover': { borderColor: '#4f46e5' },
                            }}
                        />
                    ))}
                </Box>

                <Grid container spacing={2}>
                    {/* Search by Employee Name or ID */}
                    <Grid item xs={12} sm={6} md={3}>
                        <TextField
                            fullWidth
                            size="small"
                            label="Search"
                            placeholder="Employee name or ID..."
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value);
                                setPage(0);
                            }}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon sx={{ color: '#94a3b8', fontSize: 20 }} />
                                    </InputAdornment>
                                ),
                                endAdornment: searchTerm ? (
                                    <InputAdornment position="end">
                                        <IconButton size="small" onClick={() => setSearchTerm('')}>
                                            <ClearIcon fontSize="small" />
                                        </IconButton>
                                    </InputAdornment>
                                ) : null,
                            }}
                        />
                    </Grid>

                    {/* From Date */}
                    <Grid item xs={12} sm={6} md={2.25}>
                        <TextField
                            fullWidth
                            size="small"
                            type="date"
                            label="From Date"
                            value={startDate}
                            onChange={(e) => {
                                setStartDate(e.target.value);
                                setActivePreset(null);
                                setPage(0);
                            }}
                            InputLabelProps={{ shrink: true }}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <DateRangeIcon sx={{ color: '#94a3b8', fontSize: 18 }} />
                                    </InputAdornment>
                                ),
                                endAdornment: startDate ? (
                                    <InputAdornment position="end">
                                        <IconButton size="small" onClick={() => { setStartDate(''); setActivePreset(null); }}>
                                            <ClearIcon fontSize="small" />
                                        </IconButton>
                                    </InputAdornment>
                                ) : null,
                            }}
                        />
                    </Grid>

                    {/* To Date */}
                    <Grid item xs={12} sm={6} md={2.25}>
                        <TextField
                            fullWidth
                            size="small"
                            type="date"
                            label="To Date"
                            value={endDate}
                            onChange={(e) => {
                                setEndDate(e.target.value);
                                setActivePreset(null);
                                setPage(0);
                            }}
                            InputLabelProps={{ shrink: true }}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <DateRangeIcon sx={{ color: '#94a3b8', fontSize: 18 }} />
                                    </InputAdornment>
                                ),
                                endAdornment: endDate ? (
                                    <InputAdornment position="end">
                                        <IconButton size="small" onClick={() => { setEndDate(''); setActivePreset(null); }}>
                                            <ClearIcon fontSize="small" />
                                        </IconButton>
                                    </InputAdornment>
                                ) : null,
                            }}
                        />
                    </Grid>

                    {/* Filter by Month */}
                    <Grid item xs={12} sm={6} md={2}>
                        <FormControl fullWidth size="small">
                            <InputLabel id="month-filter-label">Month</InputLabel>
                            <Select
                                labelId="month-filter-label"
                                label="Month"
                                value={selectedMonth}
                                onChange={(e) => {
                                    setSelectedMonth(e.target.value);
                                    setActivePreset(null);
                                    setPage(0);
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

                    {/* Filter by Year */}
                    <Grid item xs={12} sm={6} md={2.5}>
                        <FormControl fullWidth size="small">
                            <InputLabel id="year-filter-label">Year</InputLabel>
                            <Select
                                labelId="year-filter-label"
                                label="Year"
                                value={selectedYear}
                                onChange={(e) => {
                                    setSelectedYear(e.target.value);
                                    setActivePreset(null);
                                    setPage(0);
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

                    {/* Filter by Specific Employee */}
                    <Grid item xs={12} md={12}>
                        <FormControl fullWidth size="small">
                            <InputLabel id="employee-filter-label">Filter by Specific Employee</InputLabel>
                            <Select
                                labelId="employee-filter-label"
                                label="Filter by Specific Employee"
                                value={selectedEmployeeId}
                                onChange={(e) => {
                                    setSelectedEmployeeId(e.target.value);
                                    setPage(0);
                                }}
                            >
                                <MenuItem value="ALL">All Employees ({employees.length})</MenuItem>
                                {employees.map((emp) => (
                                    <MenuItem key={emp.id} value={emp.id}>
                                        {emp.firstName} {emp.lastName} {emp.employeeId ? `(${emp.employeeId})` : ''}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>
                </Grid>
            </Paper>

            {/* Payslips Table */}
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
                            <TableCell sx={{ fontWeight: 700, color: '#475569', fontSize: '0.8125rem' }}>ID</TableCell>
                            <TableCell sx={{ fontWeight: 700, color: '#475569', fontSize: '0.8125rem' }}>Employee</TableCell>
                            <TableCell sx={{ fontWeight: 700, color: '#475569', fontSize: '0.8125rem' }}>Month / Year</TableCell>
                            <TableCell sx={{ fontWeight: 700, color: '#475569', fontSize: '0.8125rem' }}>Gross Salary</TableCell>
                            <TableCell sx={{ fontWeight: 700, color: '#475569', fontSize: '0.8125rem' }}>Net Salary</TableCell>
                            <TableCell align="center" sx={{ fontWeight: 700, color: '#475569', fontSize: '0.8125rem' }}>Actions</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {loading ? (
                            <TableRow>
                                <TableCell colSpan={6} align="center" sx={{ py: 6, color: '#64748b' }}>
                                    Loading payslips...
                                </TableCell>
                            </TableRow>
                        ) : filteredPayslips.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} align="center" sx={{ py: 8 }}>
                                    <Box sx={{ textAlign: 'center' }}>
                                        <Avatar sx={{ width: 48, height: 48, backgroundColor: '#f1f5f9', color: '#64748b', mx: 'auto', mb: 1.5 }}>
                                            <ReceiptIcon fontSize="medium" />
                                        </Avatar>
                                        <Typography variant="subtitle1" sx={{ fontWeight: 600, color: '#1e293b' }}>
                                            No payslips found
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                                            {hasActiveFilters ? 'No payslips match your current date range and filter criteria. Try adjusting or clearing filters.' : 'No payslips have been generated yet.'}
                                        </Typography>
                                        {hasActiveFilters && (
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                onClick={handleClearFilters}
                                                sx={{ mt: 2, textTransform: 'none', borderRadius: '6px' }}
                                            >
                                                Clear All Filters
                                            </Button>
                                        )}
                                    </Box>
                                </TableCell>
                            </TableRow>
                        ) : (
                            filteredPayslips
                                .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                                .map((payslip) => {
                                    const emp = getEmployee(payslip.employee_id);
                                    const empName = getEmployeeName(payslip.employee_id);

                                    return (
                                        <TableRow key={payslip.id} hover sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                                            <TableCell sx={{ fontWeight: 600, color: '#64748b' }}>
                                                #{payslip.id}
                                            </TableCell>
                                            <TableCell>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
                                                    <Avatar
                                                        sx={{
                                                            width: 32,
                                                            height: 32,
                                                            fontSize: '0.78rem',
                                                            fontWeight: 700,
                                                            backgroundColor: '#e0e7ff',
                                                            color: '#4338ca',
                                                        }}
                                                    >
                                                        {empName?.charAt(0) || 'E'}
                                                    </Avatar>
                                                    <Box>
                                                        <Typography variant="body2" sx={{ fontWeight: 600, color: '#0f172a' }}>
                                                            {empName}
                                                        </Typography>
                                                        {emp?.employeeId && (
                                                            <Typography variant="caption" sx={{ color: '#64748b' }}>
                                                                {emp.employeeId}
                                                            </Typography>
                                                        )}
                                                    </Box>
                                                </Box>
                                            </TableCell>
                                            <TableCell>
                                                <Chip
                                                    label={`${getMonthName(payslip.month)} ${payslip.year}`}
                                                    size="small"
                                                    sx={{
                                                        backgroundColor: '#f8fafc',
                                                        border: '1px solid #e2e8f0',
                                                        fontWeight: 600,
                                                        fontSize: '0.78rem',
                                                        color: '#334155',
                                                    }}
                                                />
                                            </TableCell>
                                            <TableCell sx={{ fontWeight: 600, color: '#475569' }}>
                                                ₹{Number(payslip.gross_salary || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </TableCell>
                                            <TableCell sx={{ color: '#0284c7', fontWeight: 700, fontSize: '0.9rem' }}>
                                                ₹{Number(payslip.net_salary || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </TableCell>
                                            <TableCell align="center">
                                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
                                                    <Tooltip title="View Payslip PDF">
                                                        <IconButton
                                                            size="small"
                                                            sx={{ color: '#0284c7', '&:hover': { backgroundColor: '#e0f2fe' } }}
                                                            onClick={() => handleView(payslip.id!)}
                                                        >
                                                            <ViewIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                    <Tooltip title="Download Payslip PDF">
                                                        <IconButton
                                                            size="small"
                                                            sx={{ color: '#16a34a', '&:hover': { backgroundColor: '#dcfce7' } }}
                                                            onClick={() => handleDownload(payslip.id!, payslip.employee_id, payslip.month, payslip.year)}
                                                        >
                                                            <DownloadIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                    <Tooltip title="Edit Payslip">
                                                        <IconButton
                                                            size="small"
                                                            sx={{ color: '#4f46e5', '&:hover': { backgroundColor: '#ede9fe' } }}
                                                            onClick={() => navigate(`/payslips/edit/${payslip.id}`)}
                                                        >
                                                            <EditIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                    <Tooltip title="Delete Payslip">
                                                        <IconButton
                                                            size="small"
                                                            sx={{ color: '#dc2626', '&:hover': { backgroundColor: '#fee2e2' } }}
                                                            onClick={() => handleDelete(payslip.id!)}
                                                        >
                                                            <DeleteIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                </Box>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                        )}
                    </TableBody>
                </Table>
                <TablePagination
                    rowsPerPageOptions={[5, 10, 25, 50]}
                    component="div"
                    count={filteredPayslips.length}
                    rowsPerPage={rowsPerPage}
                    page={page}
                    onPageChange={(e, newPage) => setPage(newPage)}
                    onRowsPerPageChange={(e) => {
                        setRowsPerPage(parseInt(e.target.value, 10));
                        setPage(0);
                    }}
                />
            </TableContainer>
        </Box>
    );
};

export default PayslipList;
