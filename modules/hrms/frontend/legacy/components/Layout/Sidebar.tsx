// @ts-nocheck
import React, { useState } from 'react';
import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Collapse,
  Divider,
  Typography,
  Box,
  Avatar,
  Chip,
  alpha,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  Dashboard as DashboardIcon,
  People as PeopleIcon,
  Settings as SettingsIcon,
  ExpandLess,
  ExpandMore,
  Person as PersonIcon,
  Business as BusinessIcon,
  Work as WorkIcon,
  AccountBalance as BankIcon,
  School as SchoolIcon,
  Description as DocumentIcon,
  Schedule as ScheduleIcon,
  LocationOn as LocationIcon,
  Payment as PaymentIcon,
  Assessment as AssessmentIcon,
  Computer as AssetIcon,
  Assignment as TaskIcon,
  TrendingUp as PromotionIcon,
  LocalHospital as BenefitsIcon,
  Notifications as NotificationIcon,
  AccountCircle as ProfileIcon,
  ChevronRight as ChevronRightIcon,
  ChevronLeft as ChevronLeftIcon,
  EmojiEvents as AwardIcon,
  Gavel as ComplianceIcon,
  School as TrainingIcon,
  Badge as CardIcon,
  Apps as AppsIcon,
  ReceiptLong as ReceiptIcon,
} from '@mui/icons-material';
import { useNavigate, useLocation } from '@hrms/router';
import { useAuth } from '../../contexts/AuthContext';

const drawerWidth = 260;

interface SidebarProps {
  open?: boolean;
  onToggle?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ open = true, onToggle }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [openModule, setOpenModule] = useState<string | null>(() => {
    if (location.pathname.startsWith('/manager/attendance') || location.pathname.startsWith('/attendance')) return 'attendance';
    if (location.pathname.startsWith('/payroll') || location.pathname.startsWith('/documents/appointment-letter')) return 'payroll';
    if (location.pathname.startsWith('/masters')) return 'masters';
    return null;
  });

  const toggleModule = (moduleKey: string) => {
    setOpenModule(prev => (prev === moduleKey ? null : moduleKey));
  };

  const handleAttendanceClick = () => {
    if (openModule === 'attendance') {
      setOpenModule(null);
    } else {
      setOpenModule('attendance');
      if (location.pathname !== '/manager/attendance') {
        navigate('/manager/attendance');
      }
    }
  };

  const handleMastersClick = () => {
    toggleModule('masters');
  };

  const attendanceOpen = openModule === 'attendance';
  const payrollOpen = openModule === 'payroll';
  const moreModulesOpen = openModule === 'moreModules';
  const mastersOpen = openModule === 'masters';

  const role = user?.role || 'employee';

  const isActive = (path: string) => {
    return location.pathname === path || (path !== '/' && location.pathname.startsWith(path + '/'));
  };

  // Primary core navigation items based on role
  const primaryMenuItems = [
    { text: 'Dashboard', icon: <DashboardIcon sx={{ fontSize: 20 }} />, path: '/dashboard', roles: ['hr', 'admin'] },
    { text: 'Employees', icon: <PeopleIcon sx={{ fontSize: 20 }} />, path: '/employees', roles: ['hr', 'admin'] },
    { text: 'Assets', icon: <AssetIcon sx={{ fontSize: 20 }} />, path: '/assets', roles: ['hr', 'admin'] },
    { text: 'KRA Management', icon: <AssessmentIcon sx={{ fontSize: 20 }} />, path: '/kra/dashboard', roles: ['hr', 'admin'] },
    { text: 'Tasks', icon: <TaskIcon sx={{ fontSize: 20 }} />, path: role === 'hr' ? '/tasks/hr' : '/tasks/admin', roles: ['hr', 'admin'] },
    
    // Employee only items
    { text: 'My Tasks', icon: <TaskIcon sx={{ fontSize: 20 }} />, path: '/tasks/my', roles: ['employee'] },
    { text: 'My KRA', icon: <AssessmentIcon sx={{ fontSize: 20 }} />, path: '/my-kra', roles: ['employee'] },
    { text: 'My Attendance', icon: <ScheduleIcon sx={{ fontSize: 20 }} />, path: '/attendance', roles: ['employee'] },
    { text: 'My Payslips', icon: <PaymentIcon sx={{ fontSize: 20 }} />, path: '/my-payslips', roles: ['employee'] },
    { text: 'My Profile', icon: <ProfileIcon sx={{ fontSize: 20 }} />, path: '/profile', roles: ['employee'] },
  ].filter(item => item.roles.includes(role as any));

  // Secondary / extended modules
  const secondaryModules = [
    { text: 'Promotions', icon: <PromotionIcon sx={{ fontSize: 18 }} />, path: '/promotions', roles: ['admin'] },
    { text: 'Training', icon: <TrainingIcon sx={{ fontSize: 18 }} />, path: '/training', roles: ['hr', 'admin'] },
    { text: 'Awards & Certifications', icon: <AwardIcon sx={{ fontSize: 18 }} />, path: '/awards', roles: ['admin'] },
    { text: 'Compliance (ESI/PF)', icon: <ComplianceIcon sx={{ fontSize: 18 }} />, path: '/compliance', roles: ['admin'] },
    { text: 'ID & Visiting Cards', icon: <CardIcon sx={{ fontSize: 18 }} />, path: '/cards', roles: ['admin'] },
    { text: 'Benefits', icon: <BenefitsIcon sx={{ fontSize: 18 }} />, path: '/benefits/insurance', roles: ['admin'] },
    { text: 'Notifications', icon: <NotificationIcon sx={{ fontSize: 18 }} />, path: '/communication/notifications', roles: ['admin'] },
  ].filter(item => item.roles.includes(role as any));

  const masterItems = [
    { text: 'Manpower Types', icon: <PersonIcon sx={{ fontSize: 18 }} />, path: '/masters/manpower-types' },
    { text: 'Departments', icon: <BusinessIcon sx={{ fontSize: 18 }} />, path: '/masters/departments' },
    { text: 'Designations', icon: <WorkIcon sx={{ fontSize: 18 }} />, path: '/masters/designations' },
    { text: 'Shifts', icon: <ScheduleIcon sx={{ fontSize: 18 }} />, path: '/masters/shifts' },
    { text: 'Work Locations', icon: <LocationIcon sx={{ fontSize: 18 }} />, path: '/masters/work-locations' },
    { text: 'Banks', icon: <BankIcon sx={{ fontSize: 18 }} />, path: '/masters/banks' },
    { text: 'Payment Modes', icon: <PaymentIcon sx={{ fontSize: 18 }} />, path: '/masters/payment-modes' },
    { text: 'Qualifications', icon: <SchoolIcon sx={{ fontSize: 18 }} />, path: '/masters/qualifications' },
    { text: 'Document Types', icon: <DocumentIcon sx={{ fontSize: 18 }} />, path: '/masters/document-types' },
  ];

  const renderNavButton = (text: string, icon: React.ReactNode, path: string, active: boolean, isSubItem = false) => (
    <ListItem disablePadding sx={{ mb: 0.3 }} key={text}>
      <ListItemButton
        selected={active}
        onClick={() => {
          if (!isSubItem) {
            setOpenModule(null);
          }
          navigate(path);
        }}
        sx={{
          borderRadius: '8px',
          py: 0.65,
          px: isSubItem ? 1.5 : 1.5,
          pl: isSubItem ? 3.5 : 1.5,
          minHeight: 36,
          transition: 'all 0.15s ease-in-out',
          '&:hover': {
            backgroundColor: active ? 'transparent' : alpha('#4f46e5', 0.07),
            color: active ? 'white' : '#1e293b',
            transform: 'translateX(2px)',
          },
          '&.Mui-selected': {
            background: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)',
            color: 'white',
            boxShadow: '0 2px 8px rgba(79, 70, 229, 0.28)',
            '&:hover': {
              background: 'linear-gradient(135deg, #4338ca 0%, #4f46e5 100%)',
            },
            '& .MuiListItemIcon-root': {
              color: 'white',
            },
            '& .MuiListItemText-primary': {
              fontWeight: 600,
            },
          },
        }}
      >
        <ListItemIcon
          sx={{
            minWidth: 32,
            color: active ? 'white' : '#64748b',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          {icon}
        </ListItemIcon>
        <ListItemText
          primary={text}
          primaryTypographyProps={{
            fontSize: isSubItem ? '0.8125rem' : '0.845rem',
            fontWeight: active ? 600 : 500,
            color: active ? 'white' : '#334155',
            lineHeight: 1.2,
          }}
        />
        {active && !isSubItem && (
          <ChevronRightIcon sx={{ fontSize: 16, color: 'white', opacity: 0.8 }} />
        )}
      </ListItemButton>
    </ListItem>
  );

  return (
    <Drawer
      variant="persistent"
      anchor="left"
      open={open}
      sx={{
        width: open ? drawerWidth : 0,
        flexShrink: 0,
        display: open ? 'block' : 'none',
        '& .MuiDrawer-paper': {
          width: drawerWidth,
          boxSizing: 'border-box',
          backgroundColor: '#ffffff',
          borderRight: '1px solid #e2e8f0',
          boxShadow: '1px 0 6px rgba(0, 0, 0, 0.03)',
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
          overflow: 'hidden',
        },
      }}
    >
      {/* Sleek Compact Header */}
      <Box
        sx={{
          px: 2,
          py: 1.5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid #f1f5f9',
          minHeight: 56,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
          <Box
            sx={{
              width: 32,
              height: 32,
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              boxShadow: '0 2px 6px rgba(79, 70, 229, 0.3)',
              fontWeight: 800,
              fontSize: '0.9rem',
              letterSpacing: '-0.5px',
            }}
          >
            D
          </Box>
          <Box>
            <Typography
              variant="subtitle1"
              sx={{
                fontWeight: 700,
                fontSize: '0.95rem',
                color: '#0f172a',
                lineHeight: 1.1,
                letterSpacing: '-0.2px',
              }}
            >
              DKG HRMS
            </Typography>
            <Typography
              variant="caption"
              sx={{
                fontSize: '0.68rem',
                color: '#64748b',
                fontWeight: 500,
              }}
            >
              Human Resources
            </Typography>
          </Box>
        </Box>

        {onToggle && (
          <Tooltip title="Collapse Sidebar">
            <IconButton
              onClick={onToggle}
              size="small"
              sx={{
                color: '#64748b',
                p: 0.5,
                borderRadius: '6px',
                '&:hover': { backgroundColor: '#f1f5f9', color: '#0f172a' },
              }}
            >
              <ChevronLeftIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      {/* Main Navigation List - Clean & No-Scroll Optimized */}
      <Box
        sx={{
          flex: 1,
          overflowY: 'auto',
          px: 1.2,
          py: 1,
          // Sleek subtle scrollbar
          scrollbarWidth: 'thin',
          scrollbarColor: '#e2e8f0 transparent',
          '&::-webkit-scrollbar': {
            width: '4px',
          },
          '&::-webkit-scrollbar-track': {
            background: 'transparent',
          },
          '&::-webkit-scrollbar-thumb': {
            backgroundColor: '#cbd5e1',
            borderRadius: '4px',
          },
        }}
      >
        <List disablePadding>
          {/* Main Items */}
          {primaryMenuItems.map((item) => renderNavButton(item.text, item.icon, item.path, isActive(item.path)))}

          {/* Attendance Section (for HR / Admin) */}
          {role !== 'employee' && (
            <>
              <ListItem disablePadding sx={{ mb: 0.3 }}>
                <ListItemButton
                  onClick={handleAttendanceClick}
                  selected={location.pathname.startsWith('/manager/attendance') || location.pathname.startsWith('/attendance')}
                  sx={{
                    borderRadius: '8px',
                    py: 0.65,
                    px: 1.5,
                    minHeight: 36,
                    transition: 'all 0.15s ease-in-out',
                    '&:hover': {
                      backgroundColor: alpha('#4f46e5', 0.07),
                      color: '#1e293b',
                      transform: 'translateX(2px)',
                    },
                    '&.Mui-selected': {
                      background: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)',
                      color: 'white',
                      boxShadow: '0 2px 8px rgba(79, 70, 229, 0.28)',
                      '& .MuiListItemIcon-root': { color: 'white' },
                      '& .MuiListItemText-primary': { fontWeight: 600 },
                    },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 32, color: (location.pathname.startsWith('/manager/attendance') || location.pathname.startsWith('/attendance')) ? 'white' : '#64748b' }}>
                    <ScheduleIcon sx={{ fontSize: 20 }} />
                  </ListItemIcon>
                  <ListItemText
                    primary="Attendance"
                    primaryTypographyProps={{
                      fontSize: '0.845rem',
                      fontWeight: 500,
                      color: (location.pathname.startsWith('/manager/attendance') || location.pathname.startsWith('/attendance')) ? 'white' : '#334155',
                    }}
                  />
                  {attendanceOpen ? <ExpandLess sx={{ fontSize: 18 }} /> : <ExpandMore sx={{ fontSize: 18 }} />}
                </ListItemButton>
              </ListItem>

              <Collapse in={attendanceOpen} timeout="auto" unmountOnExit>
                <List component="div" disablePadding sx={{ mt: 0.2 }}>
                  {renderNavButton('Management', <ScheduleIcon sx={{ fontSize: 18 }} />, '/manager/attendance', isActive('/manager/attendance'), true)}
                  {renderNavButton('Employee Attendance', <PeopleIcon sx={{ fontSize: 18 }} />, '/attendance/employee', isActive('/attendance/employee'), true)}
                  {renderNavButton('My Attendance', <ScheduleIcon sx={{ fontSize: 18 }} />, '/attendance', location.pathname === '/attendance', true)}
                </List>
              </Collapse>
            </>
          )}

          {/* Payroll Section (for Admin / HR) */}
          {(role === 'admin' || role === 'hr') && (
            <>
              <ListItem disablePadding sx={{ mb: 0.3 }}>
                <ListItemButton
                  onClick={() => toggleModule('payroll')}
                  selected={location.pathname.startsWith('/payroll') || location.pathname.startsWith('/documents/appointment-letter')}
                  sx={{
                    borderRadius: '8px',
                    py: 0.65,
                    px: 1.5,
                    minHeight: 36,
                    transition: 'all 0.15s ease-in-out',
                    '&:hover': {
                      backgroundColor: alpha('#4f46e5', 0.07),
                      color: '#1e293b',
                      transform: 'translateX(2px)',
                    },
                    '&.Mui-selected': {
                      background: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)',
                      color: 'white',
                      boxShadow: '0 2px 8px rgba(79, 70, 229, 0.28)',
                      '& .MuiListItemIcon-root': { color: 'white' },
                      '& .MuiListItemText-primary': { fontWeight: 600 },
                    },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 32, color: (location.pathname.startsWith('/payroll') || location.pathname.startsWith('/documents/appointment-letter')) ? 'white' : '#64748b' }}>
                    <PaymentIcon sx={{ fontSize: 20 }} />
                  </ListItemIcon>
                  <ListItemText
                    primary="Payroll & Docs"
                    primaryTypographyProps={{
                      fontSize: '0.845rem',
                      fontWeight: 500,
                      color: (location.pathname.startsWith('/payroll') || location.pathname.startsWith('/documents/appointment-letter')) ? 'white' : '#334155',
                    }}
                  />
                  {payrollOpen ? <ExpandLess sx={{ fontSize: 18 }} /> : <ExpandMore sx={{ fontSize: 18 }} />}
                </ListItemButton>
              </ListItem>

              <Collapse in={payrollOpen} timeout="auto" unmountOnExit>
                <List component="div" disablePadding sx={{ mt: 0.2 }}>
                  {role === 'admin' && renderNavButton('Payroll Processing', <PaymentIcon sx={{ fontSize: 18 }} />, '/payroll', location.pathname === '/payroll', true)}
                  {renderNavButton('Payment Sheet', <ReceiptIcon sx={{ fontSize: 18 }} />, '/payroll/payment-sheet', isActive('/payroll/payment-sheet'), true)}
                  {renderNavButton('Appointment Letters', <DocumentIcon sx={{ fontSize: 18 }} />, '/documents/appointment-letter', isActive('/documents/appointment-letter'), true)}
                </List>
              </Collapse>
            </>
          )}

          {/* More Modules (Under Development / Extra Tools) */}
          {secondaryModules.length > 0 && (
            <>
              <ListItem disablePadding sx={{ mb: 0.3 }}>
                <ListItemButton
                  onClick={() => toggleModule('moreModules')}
                  selected={secondaryModules.some(m => isActive(m.path))}
                  sx={{
                    borderRadius: '8px',
                    py: 0.65,
                    px: 1.5,
                    minHeight: 36,
                    transition: 'all 0.15s ease-in-out',
                    '&:hover': {
                      backgroundColor: alpha('#4f46e5', 0.07),
                      color: '#1e293b',
                      transform: 'translateX(2px)',
                    },
                    '&.Mui-selected': {
                      background: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)',
                      color: 'white',
                      boxShadow: '0 2px 8px rgba(79, 70, 229, 0.28)',
                      '& .MuiListItemIcon-root': { color: 'white' },
                      '& .MuiListItemText-primary': { fontWeight: 600 },
                    },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 32, color: secondaryModules.some(m => isActive(m.path)) ? 'white' : '#64748b' }}>
                    <AppsIcon sx={{ fontSize: 20 }} />
                  </ListItemIcon>
                  <ListItemText
                    primary="More Modules"
                    primaryTypographyProps={{
                      fontSize: '0.845rem',
                      fontWeight: 500,
                      color: secondaryModules.some(m => isActive(m.path)) ? 'white' : '#334155',
                    }}
                  />
                  <Chip
                    label="UD"
                    size="small"
                    sx={{
                      height: 16,
                      fontSize: '0.6rem',
                      fontWeight: 700,
                      backgroundColor: secondaryModules.some(m => isActive(m.path)) ? 'rgba(255,255,255,0.2)' : '#fef3c7',
                      color: secondaryModules.some(m => isActive(m.path)) ? 'white' : '#d97706',
                      mr: 0.5,
                    }}
                  />
                  {moreModulesOpen ? <ExpandLess sx={{ fontSize: 18 }} /> : <ExpandMore sx={{ fontSize: 18 }} />}
                </ListItemButton>
              </ListItem>

              <Collapse in={moreModulesOpen} timeout="auto" unmountOnExit>
                <List component="div" disablePadding sx={{ mt: 0.2 }}>
                  {secondaryModules.map((item) => renderNavButton(item.text, item.icon, item.path, isActive(item.path), true))}
                </List>
              </Collapse>
            </>
          )}

          {/* Masters Section (for Admin) */}
          {role === 'admin' && (
            <>
              <ListItem disablePadding sx={{ mb: 0.3 }}>
                <ListItemButton
                  onClick={handleMastersClick}
                  selected={location.pathname.startsWith('/masters')}
                  sx={{
                    borderRadius: '8px',
                    py: 0.65,
                    px: 1.5,
                    minHeight: 36,
                    transition: 'all 0.15s ease-in-out',
                    '&:hover': {
                      backgroundColor: alpha('#4f46e5', 0.07),
                      color: '#1e293b',
                      transform: 'translateX(2px)',
                    },
                    '&.Mui-selected': {
                      background: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)',
                      color: 'white',
                      boxShadow: '0 2px 8px rgba(79, 70, 229, 0.28)',
                      '& .MuiListItemIcon-root': { color: 'white' },
                      '& .MuiListItemText-primary': { fontWeight: 600 },
                    },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 32, color: location.pathname.startsWith('/masters') ? 'white' : '#64748b' }}>
                    <SettingsIcon sx={{ fontSize: 20 }} />
                  </ListItemIcon>
                  <ListItemText
                    primary="Masters"
                    primaryTypographyProps={{
                      fontSize: '0.845rem',
                      fontWeight: 500,
                      color: location.pathname.startsWith('/masters') ? 'white' : '#334155',
                    }}
                  />
                  {mastersOpen ? <ExpandLess sx={{ fontSize: 18 }} /> : <ExpandMore sx={{ fontSize: 18 }} />}
                </ListItemButton>
              </ListItem>

              <Collapse in={mastersOpen} timeout="auto" unmountOnExit>
                <List component="div" disablePadding sx={{ mt: 0.2 }}>
                  {masterItems.map((item) => renderNavButton(item.text, item.icon, item.path, isActive(item.path), true))}
                </List>
              </Collapse>
            </>
          )}
        </List>
      </Box>

      {/* Modern Compact Profile Card Pinned at Bottom */}
      <Box
        sx={{
          p: 1.2,
          borderTop: '1px solid #f1f5f9',
          backgroundColor: '#f8fafc',
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.2,
            p: 0.8,
            borderRadius: '8px',
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
          }}
        >
          <Box sx={{ position: 'relative' }}>
            <Avatar
              sx={{
                width: 32,
                height: 32,
                fontSize: '0.8rem',
                fontWeight: 700,
                background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
                color: 'white',
              }}
            >
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </Avatar>
            <Box
              sx={{
                position: 'absolute',
                bottom: -1,
                right: -1,
                width: 8,
                height: 8,
                borderRadius: '50%',
                backgroundColor: '#10b981',
                border: '1.5px solid white',
              }}
            />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              variant="body2"
              sx={{
                fontWeight: 600,
                fontSize: '0.8125rem',
                color: '#0f172a',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                lineHeight: 1.1,
              }}
            >
              {user?.name || 'User'}
            </Typography>
            <Typography
              variant="caption"
              sx={{
                fontSize: '0.675rem',
                color: '#64748b',
                fontWeight: 500,
                textTransform: 'capitalize',
              }}
            >
              {role} Account
            </Typography>
          </Box>
        </Box>
      </Box>
    </Drawer>
  );
};

export default Sidebar;
