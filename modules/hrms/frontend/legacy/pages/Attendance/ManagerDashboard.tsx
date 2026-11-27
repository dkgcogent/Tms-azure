// @ts-nocheck
import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  Snackbar,
  Alert,
  Chip,
  Avatar,
  IconButton,
  Tooltip,
  CircularProgress,
  alpha,
  Divider,
} from '@mui/material';
import {
  Schedule as ScheduleIcon,
  EditCalendar as EditCalendarIcon,
  CheckCircle as CheckIcon,
  Cancel as RejectIcon,
  Refresh as RefreshIcon,
  PendingActions as PendingActionsIcon,
  CheckCircleOutline as DoneAllIcon,
  AccessTime as TimeIcon,
  Person as PersonIcon,
} from '@mui/icons-material';
import { apiService } from '../../services/api';

const ManagerDashboard: React.FC = () => {
  const [manualPending, setManualPending] = useState<any[]>([]);
  const [regPending, setRegPending] = useState<any[]>([]);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' as 'success' | 'error' | 'warning' });
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      setRefreshing(true);
      const [man, reg] = await Promise.all([
        apiService.manualPending(),
        apiService.regularizationPending(),
      ]);
      setManualPending(man?.data || []);
      setRegPending(reg?.data || []);
    } catch {
      // ignore
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const formatDate = (dateString: string) => {
    if (!dateString) return '-';
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      return dateString;
    }
    if (typeof dateString === 'string' && dateString.includes('T')) {
      return dateString.split('T')[0];
    }
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return dateString;
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(date);
    } catch {
      return dateString;
    }
  };

  const approveManual = async (id: number, approve: boolean) => {
    try {
      setLoading(true);
      const resp = await apiService.manualApprove(id, approve);
      setSnackbar({
        open: true,
        message: resp?.message || (approve ? 'Manual attendance approved' : 'Manual attendance rejected'),
        severity: resp?.success ? 'success' : 'error'
      });
      await load();
    } catch {
      setSnackbar({ open: true, message: 'Action failed. Please try again.', severity: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const approveReg = async (id: number, approve: boolean) => {
    try {
      setLoading(true);
      const resp = await apiService.regularizationApprove(id, approve);
      setSnackbar({
        open: true,
        message: resp?.message || (approve ? 'Regularization approved' : 'Regularization rejected'),
        severity: resp?.success ? 'success' : 'error'
      });
      await load();
    } catch {
      setSnackbar({ open: true, message: 'Action failed. Please try again.', severity: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const totalPending = manualPending.length + regPending.length;

  return (
    <Box sx={{ pb: 4 }}>
      {/* Header Section */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" component="h1" fontWeight="bold" sx={{ color: '#0f172a', mb: 0.5 }}>
            Attendance Management
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Review and approve pending manual attendance entries and regularization requests.
          </Typography>
        </Box>
        <Tooltip title="Refresh Data">
          <Button
            variant="outlined"
            startIcon={refreshing ? <CircularProgress size={16} /> : <RefreshIcon />}
            onClick={load}
            disabled={refreshing}
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: 600,
              borderColor: '#e2e8f0',
              color: '#334155',
              backgroundColor: '#ffffff',
              '&:hover': { borderColor: '#cbd5e1', backgroundColor: '#f8fafc' },
            }}
          >
            Refresh
          </Button>
        </Tooltip>
      </Box>

      {/* Modern KPI Summary Cards */}
      <Grid container spacing={2.5} sx={{ mb: 3.5 }}>
        {/* Total Actions Needed */}
        <Grid item xs={12} sm={4}>
          <Card
            sx={{
              p: 2,
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
              background: totalPending > 0
                ? 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)'
                : 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box>
                <Typography variant="caption" sx={{ color: totalPending > 0 ? '#92400e' : '#166534', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Total Actions Needed
                </Typography>
                <Typography variant="h4" sx={{ fontWeight: 800, color: totalPending > 0 ? '#78350f' : '#14532d', mt: 0.5 }}>
                  {totalPending}
                </Typography>
              </Box>
              <Avatar
                sx={{
                  width: 48,
                  height: 48,
                  backgroundColor: totalPending > 0 ? '#fde68a' : '#bbf7d0',
                  color: totalPending > 0 ? '#b45309' : '#15803d',
                }}
              >
                {totalPending > 0 ? <PendingActionsIcon fontSize="medium" /> : <DoneAllIcon fontSize="medium" />}
              </Avatar>
            </Box>
          </Card>
        </Grid>

        {/* Manual Attendance Pending */}
        <Grid item xs={12} sm={4}>
          <Card
            sx={{
              p: 2,
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
              backgroundColor: '#ffffff',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box>
                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Manual Attendance
                </Typography>
                <Typography variant="h4" sx={{ fontWeight: 800, color: '#0f172a', mt: 0.5 }}>
                  {manualPending.length}
                </Typography>
              </Box>
              <Avatar
                sx={{
                  width: 48,
                  height: 48,
                  backgroundColor: '#ede9fe',
                  color: '#6d28d9',
                }}
              >
                <ScheduleIcon fontSize="medium" />
              </Avatar>
            </Box>
          </Card>
        </Grid>

        {/* Regularizations Pending */}
        <Grid item xs={12} sm={4}>
          <Card
            sx={{
              p: 2,
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
              backgroundColor: '#ffffff',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box>
                <Typography variant="caption" sx={{ color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Regularization Requests
                </Typography>
                <Typography variant="h4" sx={{ fontWeight: 800, color: '#0f172a', mt: 0.5 }}>
                  {regPending.length}
                </Typography>
              </Box>
              <Avatar
                sx={{
                  width: 48,
                  height: 48,
                  backgroundColor: '#e0f2fe',
                  color: '#0369a1',
                }}
              >
                <EditCalendarIcon fontSize="medium" />
              </Avatar>
            </Box>
          </Card>
        </Grid>
      </Grid>

      {/* Main Request Approvals Grid */}
      <Grid container spacing={3}>
        {/* Card 1: Pending Manual Attendance */}
        <Grid item xs={12} lg={6}>
          <Card
            sx={{
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.04)',
              overflow: 'hidden',
              backgroundColor: '#ffffff',
            }}
          >
            <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Avatar sx={{ width: 36, height: 36, backgroundColor: '#ede9fe', color: '#6d28d9' }}>
                  <ScheduleIcon fontSize="small" />
                </Avatar>
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#0f172a', lineHeight: 1.2 }}>
                    Pending Manual Attendance
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Requires manager review for manual punch entries
                  </Typography>
                </Box>
              </Box>
              <Chip
                label={`${manualPending.length} Pending`}
                size="small"
                color={manualPending.length > 0 ? 'warning' : 'default'}
                sx={{ fontWeight: 'bold' }}
              />
            </Box>

            <CardContent sx={{ p: 0, '&:last-child': { pb: 0 } }}>
              {manualPending.length > 0 ? (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow sx={{ backgroundColor: '#f8fafc' }}>
                        <TableCell sx={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Employee</TableCell>
                        <TableCell sx={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Date</TableCell>
                        <TableCell sx={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Time (In / Out)</TableCell>
                        <TableCell sx={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }} align="right">Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {manualPending.map((r) => (
                        <TableRow key={r.id} hover sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
                              <Avatar
                                sx={{
                                  width: 28,
                                  height: 28,
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  backgroundColor: '#6366f1',
                                  color: 'white',
                                }}
                              >
                                {r.first_name?.charAt(0) || 'E'}
                              </Avatar>
                              <Box>
                                <Typography variant="body2" sx={{ fontWeight: 600, color: '#1e293b' }}>
                                  {r.first_name} {r.last_name}
                                </Typography>
                                {r.employee_id && (
                                  <Typography variant="caption" sx={{ color: '#64748b' }}>
                                    {r.employee_id}
                                  </Typography>
                                )}
                              </Box>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={formatDate(r.date)}
                              size="small"
                              variant="outlined"
                              sx={{ fontWeight: 500, fontSize: '0.75rem' }}
                            />
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                              <Chip
                                label={`In: ${r.check_in_time || '-'}`}
                                size="small"
                                sx={{ height: 22, fontSize: '0.7rem', backgroundColor: '#dcfce7', color: '#15803d', fontWeight: 600 }}
                              />
                              <Chip
                                label={`Out: ${r.check_out_time || '-'}`}
                                size="small"
                                sx={{ height: 22, fontSize: '0.7rem', backgroundColor: '#f1f5f9', color: '#475569', fontWeight: 600 }}
                              />
                            </Box>
                          </TableCell>
                          <TableCell align="right">
                            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                              <Button
                                size="small"
                                variant="contained"
                                color="success"
                                startIcon={<CheckIcon fontSize="small" />}
                                onClick={() => approveManual(r.id, true)}
                                disabled={loading}
                                sx={{ py: 0.4, px: 1.2, textTransform: 'none', fontSize: '0.75rem', fontWeight: 600, borderRadius: '6px' }}
                              >
                                Approve
                              </Button>
                              <Button
                                size="small"
                                variant="outlined"
                                color="error"
                                startIcon={<RejectIcon fontSize="small" />}
                                onClick={() => approveManual(r.id, false)}
                                disabled={loading}
                                sx={{ py: 0.4, px: 1.2, textTransform: 'none', fontSize: '0.75rem', fontWeight: 600, borderRadius: '6px' }}
                              >
                                Reject
                              </Button>
                            </Box>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Box sx={{ py: 6, px: 3, textAlign: 'center' }}>
                  <Avatar sx={{ width: 48, height: 48, backgroundColor: '#f0fdf4', color: '#16a34a', mx: 'auto', mb: 1.5 }}>
                    <DoneAllIcon fontSize="medium" />
                  </Avatar>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600, color: '#1e293b' }}>
                    All Caught Up!
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    There are no pending manual attendance requests to review.
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Card 2: Pending Regularizations */}
        <Grid item xs={12} lg={6}>
          <Card
            sx={{
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.04)',
              overflow: 'hidden',
              backgroundColor: '#ffffff',
            }}
          >
            <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Avatar sx={{ width: 36, height: 36, backgroundColor: '#e0f2fe', color: '#0369a1' }}>
                  <EditCalendarIcon fontSize="small" />
                </Avatar>
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#0f172a', lineHeight: 1.2 }}>
                    Pending Regularizations
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Review requested attendance date & time corrections
                  </Typography>
                </Box>
              </Box>
              <Chip
                label={`${regPending.length} Pending`}
                size="small"
                color={regPending.length > 0 ? 'info' : 'default'}
                sx={{ fontWeight: 'bold' }}
              />
            </Box>

            <CardContent sx={{ p: 0, '&:last-child': { pb: 0 } }}>
              {regPending.length > 0 ? (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow sx={{ backgroundColor: '#f8fafc' }}>
                        <TableCell sx={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Employee</TableCell>
                        <TableCell sx={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Date</TableCell>
                        <TableCell sx={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }}>Requested Change</TableCell>
                        <TableCell sx={{ fontWeight: 600, color: '#475569', fontSize: '0.8125rem' }} align="right">Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {regPending.map((r) => (
                        <TableRow key={r.id} hover sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
                              <Avatar
                                sx={{
                                  width: 28,
                                  height: 28,
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  backgroundColor: '#0284c7',
                                  color: 'white',
                                }}
                              >
                                {r.first_name?.charAt(0) || 'E'}
                              </Avatar>
                              <Box>
                                <Typography variant="body2" sx={{ fontWeight: 600, color: '#1e293b' }}>
                                  {r.first_name} {r.last_name}
                                </Typography>
                                {r.employee_id && (
                                  <Typography variant="caption" sx={{ color: '#64748b' }}>
                                    {r.employee_id}
                                  </Typography>
                                )}
                              </Box>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={formatDate(r.date)}
                              size="small"
                              variant="outlined"
                              sx={{ fontWeight: 500, fontSize: '0.75rem' }}
                            />
                          </TableCell>
                          <TableCell>
                            <Chip
                              label={r.requested_change || 'Correction Requested'}
                              size="small"
                              sx={{
                                height: 24,
                                fontSize: '0.75rem',
                                backgroundColor: '#fef3c7',
                                color: '#92400e',
                                fontWeight: 600,
                                maxWidth: 180,
                              }}
                            />
                          </TableCell>
                          <TableCell align="right">
                            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                              <Button
                                size="small"
                                variant="contained"
                                color="success"
                                startIcon={<CheckIcon fontSize="small" />}
                                onClick={() => approveReg(r.id, true)}
                                disabled={loading}
                                sx={{ py: 0.4, px: 1.2, textTransform: 'none', fontSize: '0.75rem', fontWeight: 600, borderRadius: '6px' }}
                              >
                                Approve
                              </Button>
                              <Button
                                size="small"
                                variant="outlined"
                                color="error"
                                startIcon={<RejectIcon fontSize="small" />}
                                onClick={() => approveReg(r.id, false)}
                                disabled={loading}
                                sx={{ py: 0.4, px: 1.2, textTransform: 'none', fontSize: '0.75rem', fontWeight: 600, borderRadius: '6px' }}
                              >
                                Reject
                              </Button>
                            </Box>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Box sx={{ py: 6, px: 3, textAlign: 'center' }}>
                  <Avatar sx={{ width: 48, height: 48, backgroundColor: '#f0fdf4', color: '#16a34a', mx: 'auto', mb: 1.5 }}>
                    <DoneAllIcon fontSize="medium" />
                  </Avatar>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600, color: '#1e293b' }}>
                    All Caught Up!
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    There are no pending regularization requests to review.
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Action Snackbar Feedback */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          severity={snackbar.severity}
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          variant="filled"
          sx={{ fontWeight: 600 }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default ManagerDashboard;
