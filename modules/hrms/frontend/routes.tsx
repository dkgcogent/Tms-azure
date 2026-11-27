// HRMS routes (phase 2). Generated from HRMS-azure/.../frontend-hrms/src/App.tsx — same pages, same layout,
// same route table. Differences: paths are relative to /hrms, the HRMS /login route is gone (suite login),
// and '/' redirects by role exactly like the old Login page did after sign-in.
import React from 'react';
import { Box } from '@mui/material';
import { Navigate, Outlet, Route, Routes } from '@hrms/router';
import { useAuth } from './legacy/contexts/AuthContext';
import Sidebar from './legacy/components/Layout/Sidebar';
import Header from './legacy/components/Layout/Header';
import ProtectedRoute from './legacy/routes/ProtectedRoute';
import RoleRoute from './legacy/routes/RoleRoute';
import Dashboard from './legacy/pages/Dashboard';
import EmployeeList from './legacy/pages/Employee/EmployeeList';
import EmployeeForm from './legacy/pages/Employee/EmployeeForm';
import EmployeeDocuments from './legacy/pages/Employee/EmployeeDocuments';
import EnhancedEmployeeProfile from './legacy/pages/Employee/EnhancedEmployeeProfile';
import ExitManagementForm from './legacy/pages/Employee/ExitManagementForm';
import PromotionManagementForm from './legacy/pages/Employee/PromotionManagementForm';
import ManpowerTypeList from './legacy/pages/Masters/ManpowerTypeList';
import DepartmentList from './legacy/pages/Masters/DepartmentList';
import DesignationList from './legacy/pages/Masters/DesignationList';
import ShiftList from './legacy/pages/Masters/ShiftList';
import WorkLocationList from './legacy/pages/Masters/WorkLocationList';
import BankList from './legacy/pages/Masters/BankList';
import PaymentModeList from './legacy/pages/Masters/PaymentModeList';
import QualificationList from './legacy/pages/Masters/QualificationList';
import DocumentTypeList from './legacy/pages/Masters/DocumentTypeList';
import CustomerList from './legacy/pages/Masters/CustomerList';
import ProjectList from './legacy/pages/Masters/ProjectList';
import LeaveForm from './legacy/pages/Leave/LeaveForm';
import LeaveApprovalForm from './legacy/pages/Leave/LeaveApprovalForm';
import LeaveBalanceForm from './legacy/pages/Leave/LeaveBalanceForm';
import PayrollForm from './legacy/pages/Payroll/PayrollForm';
import PayslipList from './legacy/pages/Payroll/PayslipList';
import PaymentSheet from './legacy/pages/Payroll/PaymentSheet';
import PerformanceForm from './legacy/pages/Performance/PerformanceForm';
import AppraisalManagementForm from './legacy/pages/Performance/AppraisalManagementForm';
import KRADashboard from './legacy/pages/KRA/KRADashboard';
import KRATemplateList from './legacy/pages/KRA/KRATemplateList';
import KRATemplateForm from './legacy/pages/KRA/KRATemplateForm';
import KRAAssignment from './legacy/pages/KRA/KRAAssignment';
import KRAImport from './legacy/pages/KRA/KRAImport';
import KRAExport from './legacy/pages/KRA/KRAExport';
import KRAVersionHistory from './legacy/pages/KRA/KRAVersionHistory';
import KRAAuditLogs from './legacy/pages/KRA/KRAAuditLogs';
import MyKRA from './legacy/pages/KRA/MyKRA';
import KRAView from './legacy/pages/KRA/KRAView';
import TrainingProgramForm from './legacy/pages/Training/TrainingProgramForm';
import TrainingEnrollmentForm from './legacy/pages/Training/TrainingEnrollmentForm';
import TrainingManagementForm from './legacy/pages/Training/TrainingManagementForm';
import AwardsCertificationsForm from './legacy/pages/Awards/AwardsCertificationsForm';
import ComplianceForm from './legacy/pages/Compliance/ComplianceForm';
import CardManagementForm from './legacy/pages/Cards/CardManagementForm';
import HRPolicyForm from './legacy/pages/Policies/HRPolicyForm';
import JobPostingForm from './legacy/pages/Recruitment/JobPostingForm';
import LetterGenerationForm from './legacy/pages/Documents/LetterGenerationForm';
import AppointmentLetterList from './legacy/pages/Documents/AppointmentLetterList';
import AppointmentLetterWorkspace from './legacy/pages/Documents/AppointmentLetterWorkspace';
import AssetList from './legacy/pages/Assets/AssetList';
import AssetForm from './legacy/pages/Assets/AssetForm';
import AssetDetail from './legacy/pages/Assets/AssetDetail';
import InsuranceBenefitsForm from './legacy/pages/Benefits/InsuranceBenefitsForm';
import EmployeeDashboard from './legacy/pages/Attendance/EmployeeDashboard';
import ManagerDashboard from './legacy/pages/Attendance/ManagerDashboard';
import EmployeeAttendance from './legacy/pages/Attendance/EmployeeAttendance';
import NotificationManagementForm from './legacy/pages/Communication/NotificationManagementForm';
import EmployeeReports from './legacy/pages/Reports/EmployeeReports';
import ReportsDashboard from './legacy/pages/Reports/ReportsDashboard';
import EmployeeListReport from './legacy/pages/Reports/EmployeeListReport';
import EmployeeAnalytics from './legacy/pages/Reports/EmployeeAnalytics';
import { EmployeeTaskDashboard } from './legacy/pages/Tasks/EmployeeTaskDashboard';
import { HRTaskDashboard } from './legacy/pages/Tasks/HRTaskDashboard';
import { AdminTaskDashboard } from './legacy/pages/Tasks/AdminTaskDashboard';
import { TaskDetailPage } from './legacy/pages/Tasks/TaskDetailPage';
import { CreateTaskPage } from './legacy/pages/Tasks/CreateTaskPage';
import MyPayslips from './legacy/pages/SelfService/MyPayslips';
import ProfileUpdateForm from './legacy/pages/SelfService/ProfileUpdateForm';

export const MainLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = React.useState<boolean>(() => {
    const saved = localStorage.getItem('sidebarOpen');
    return saved !== null ? JSON.parse(saved) : true;
  });

  const toggleSidebar = () => {
    setSidebarOpen((prev: boolean) => {
      const next = !prev;
      localStorage.setItem('sidebarOpen', JSON.stringify(next));
      return next;
    });
  };

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', maxWidth: '100vw', overflowX: 'hidden' }}>
      <Sidebar open={sidebarOpen} onToggle={toggleSidebar} />
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          bgcolor: 'background.default',
          minWidth: 0,
          maxWidth: sidebarOpen ? 'calc(100vw - 280px)' : '100vw',
          overflowX: 'hidden',
          transition: 'all 0.2s ease-in-out',
        }}
      >
        <Header onToggleSidebar={toggleSidebar} sidebarOpen={sidebarOpen} />
        <Box sx={{ p: 3, maxWidth: '100%', overflowX: 'hidden' }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
};

/** Same targets as the old Login page: employee -> tasks/my, hr -> tasks/hr, admin -> tasks/admin, else dashboard. */
function RoleHome() {
  const { user } = useAuth();
  const target =
    user?.role === 'employee' ? '/tasks/my' : user?.role === 'hr' ? '/tasks/hr' : user?.role === 'admin' ? '/tasks/admin' : '/dashboard';
  return <Navigate to={target} replace />;
}

export function HrmsRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<RoleHome />} />
      <Route path="dashboard" element={<Dashboard />} />

      {/* Employee Management */}
      <Route path="employees" element={<EmployeeList />} />
      <Route path="employees/new" element={<EmployeeForm />} />
      <Route path="employees/edit/:id" element={<EmployeeForm />} />
      <Route path="employees/:id/documents" element={<EmployeeDocuments />} />
      <Route path="employees/:id/profile" element={<EnhancedEmployeeProfile />} />
      <Route path="employees/:id/exit" element={<ExitManagementForm />} />
      <Route path="employees/:id/promotions" element={<PromotionManagementForm />} />
      <Route path="promotions" element={<PromotionManagementForm />} />

      {/* Leave Management */}
      <Route path="leave" element={<LeaveForm />} />
      <Route path="leave/new" element={<LeaveForm />} />
      <Route path="leave/edit/:id" element={<LeaveForm />} />
      <Route path="leave/approvals" element={<LeaveApprovalForm />} />
      <Route path="leave/balances" element={<LeaveBalanceForm />} />

      {/* Payroll */}
      <Route path="payroll" element={<PayrollForm />} />
      <Route path="payroll/new" element={<PayrollForm />} />
      <Route path="payroll/edit/:id" element={<PayrollForm />} />
      <Route path="payroll/payment-sheet" element={<PaymentSheet />} />
      <Route path="payment-sheet" element={<PaymentSheet />} />
      <Route path="payslips" element={<PayslipList />} />
      <Route path="payslips/create" element={<PayrollForm />} />
      <Route path="payslips/edit/:id" element={<PayrollForm />} />

      {/* Performance */}
      <Route path="performance" element={<PerformanceForm />} />
      <Route path="performance/new" element={<PerformanceForm />} />
      <Route path="performance/edit/:id" element={<PerformanceForm />} />
      <Route path="performance/appraisals" element={<AppraisalManagementForm />} />
      <Route path="performance/appraisals/new" element={<AppraisalManagementForm />} />
      <Route path="performance/appraisals/edit/:id" element={<AppraisalManagementForm />} />

      {/* KRA Management */}
      <Route
        path="my-kra"
        element={
          <RoleRoute roles={['employee']}>
            <MyKRA />
          </RoleRoute>
        }
      />
      <Route path="kra/dashboard" element={<KRADashboard />} />
      <Route path="kra/templates" element={<KRATemplateList />} />
      <Route path="kra/templates/view/:id" element={<KRAView />} />
      <Route path="kra/templates/new" element={<KRATemplateForm />} />
      <Route path="kra/templates/edit/:id" element={<KRATemplateForm />} />
      <Route path="kra/assign" element={<KRAAssignment />} />
      <Route path="kra/import" element={<KRAImport />} />
      <Route path="kra/export" element={<KRAExport />} />
      <Route path="kra/history/:id" element={<KRAVersionHistory />} />
      <Route path="kra/audit-logs" element={<KRAAuditLogs />} />

      {/* Training */}
      <Route path="training" element={<TrainingManagementForm />} />
      <Route path="training/programs" element={<TrainingProgramForm />} />
      <Route path="training/enrollments" element={<TrainingEnrollmentForm />} />

      {/* Awards & Certifications */}
      <Route path="awards" element={<AwardsCertificationsForm />} />

      {/* Compliance */}
      <Route path="compliance" element={<ComplianceForm />} />

      {/* ID & Visiting Cards */}
      <Route path="cards" element={<CardManagementForm />} />

      {/* HR Policies */}
      <Route path="policies" element={<HRPolicyForm />} />

      {/* Recruitment */}
      <Route path="recruitment/jobs" element={<JobPostingForm />} />

      {/* Documents */}
      {/* <Route path="documents/offer-letter" element={<OfferLetterList />} /> */}
      {/* <Route path="documents/offer-letter/new" element={<OfferLetterForm />} /> */}
      {/* <Route path="documents/my-offer-letter" element={<MyOfferLetters />} /> */}
      <Route path="documents/letters" element={<LetterGenerationForm />} />
      <Route path="documents/appointment-letter" element={<AppointmentLetterList />} />
      <Route path="documents/appointment-letter/new" element={<AppointmentLetterWorkspace />} />
      <Route path="documents/appointment-letter/edit/:id" element={<AppointmentLetterWorkspace />} />

      {/* Assets */}
      <Route path="assets" element={<AssetList />} />
      <Route path="assets/new" element={<AssetForm />} />
      <Route path="assets/:id" element={<AssetDetail />} />
      <Route path="assets/:id/edit" element={<AssetForm />} />

      {/* Benefits */}
      <Route path="benefits/insurance" element={<InsuranceBenefitsForm />} />

      {/* Attendance */}
      <Route
        path="attendance"
        element={
          <ProtectedRoute>
            <EmployeeDashboard />
          </ProtectedRoute>
        }
      />
      <Route path="attendance/biometric" element={<Navigate to="/attendance" replace />} />
      <Route
        path="manager/attendance"
        element={
          <RoleRoute roles={['hr', 'admin']}>
            <ManagerDashboard />
          </RoleRoute>
        }
      />
      <Route
        path="attendance/employee"
        element={
          <RoleRoute roles={['hr', 'admin']}>
            <EmployeeAttendance />
          </RoleRoute>
        }
      />

      {/* Self Service */}
      <Route
        path="my-payslips"
        element={
          <RoleRoute roles={['employee', 'hr']}>
            <MyPayslips />
          </RoleRoute>
        }
      />

      {/* Communication */}
      <Route path="communication/notifications" element={<NotificationManagementForm />} />

      {/* Master Data */}
      <Route path="masters/manpower-types" element={<ManpowerTypeList />} />
      <Route path="masters/departments" element={<DepartmentList />} />
      <Route path="masters/designations" element={<DesignationList />} />
      <Route path="masters/shifts" element={<ShiftList />} />
      <Route path="masters/work-locations" element={<WorkLocationList />} />
      <Route path="masters/banks" element={<BankList />} />
      <Route path="masters/payment-modes" element={<PaymentModeList />} />
      <Route path="masters/qualifications" element={<QualificationList />} />
      <Route path="masters/document-types" element={<DocumentTypeList />} />
      <Route path="masters/customers" element={<CustomerList />} />
      <Route path="masters/projects" element={<ProjectList />} />

      {/* Reports */}
      <Route path="reports" element={<ReportsDashboard />} />
      <Route path="reports/employee-list" element={<EmployeeListReport />} />
      <Route path="reports/employee-analytics" element={<EmployeeAnalytics />} />
      <Route path="reports/employee-summary" element={<EmployeeReports />} />
      <Route path="reports/new-joiners" element={<EmployeeReports />} />
      <Route path="reports/department-wise" element={<EmployeeReports />} />
      <Route path="reports/master-data-summary" element={<EmployeeReports />} />
      <Route path="reports/department-designation" element={<EmployeeReports />} />
      <Route path="reports/growth-trends" element={<EmployeeReports />} />
      <Route path="reports/document-compliance" element={<EmployeeReports />} />
      <Route path="reports/data-audit" element={<EmployeeReports />} />

      {/* Task Management */}
      <Route
        path="tasks/my"
        element={
          <RoleRoute roles={['employee']}>
            <EmployeeTaskDashboard />
          </RoleRoute>
        }
      />
      <Route
        path="tasks/hr"
        element={
          <RoleRoute roles={['hr', 'admin']}>
            <HRTaskDashboard />
          </RoleRoute>
        }
      />
      <Route
        path="tasks/admin"
        element={
          <RoleRoute roles={['admin']}>
            <AdminTaskDashboard />
          </RoleRoute>
        }
      />
      <Route path="tasks/create" element={<CreateTaskPage />} />
      <Route path="tasks/:id" element={<TaskDetailPage />} />
      <Route path="profile" element={<ProfileUpdateForm />} />
        <Route path="*" element={<RoleHome />} />
      </Route>
    </Routes>
  );
}
