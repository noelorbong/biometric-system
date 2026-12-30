<?php

use App\Http\Middleware\RequireNfcFeature;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::post('/nfc/scans', [App\Http\Controllers\NfcController::class, 'scan'])->middleware('throttle:120,1');
Route::post('/nfc/reader-settings', [App\Http\Controllers\NfcController::class, 'readerSettings'])->middleware('throttle:30,1');
Route::post('/nfc/notification-status', [App\Http\Controllers\NfcController::class, 'notificationStatus'])->middleware('throttle:120,1');
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/nfc/display', [App\Http\Controllers\NfcDisplayController::class, 'feed'])->middleware(RequireNfcFeature::class.':nfc_display');
    Route::get('/nfc/display/stream', [App\Http\Controllers\NfcDisplayController::class, 'stream'])->middleware(RequireNfcFeature::class.':nfc_display');
    Route::get('/nfc/overview', [App\Http\Controllers\NfcController::class, 'admin'])->defaults('action', 'overview')->middleware(RequireNfcFeature::class.':nfc_cards');
    Route::post('/nfc/{action}', [App\Http\Controllers\NfcController::class, 'admin'])->where('action', 'settings|reader|card|delete-card')->middleware('throttle:60,1')->middleware(RequireNfcFeature::class.':nfc_cards');
});

Route::middleware(['auth:sanctum', RequireNfcFeature::class.':messages'])->group(function () {
    Route::get('/sms/{action}', [App\Http\Controllers\SmsController::class, 'handle'])
        ->where('action', 'incoming|messages|modems|settings');
    Route::post('/sms/{action}', [App\Http\Controllers\SmsController::class, 'handle'])
        ->where('action', 'send|settings')->middleware('throttle:30,1');
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/desktop/updater/status', [App\Http\Controllers\DesktopUpdaterBridgeController::class, 'handle']);
    Route::post('/desktop/updater/{action}', [App\Http\Controllers\DesktopUpdaterBridgeController::class, 'handle'])
        ->where('action', 'check|download|install')->middleware('throttle:10,1');
    Route::match(['get', 'post'], '/desktop/preferences', App\Http\Controllers\DesktopPreferenceController::class);
    Route::get('/desktop/version', [App\Http\Controllers\DesktopUpdateController::class, 'version']);
    Route::post('/desktop/check-updates', [App\Http\Controllers\DesktopUpdateController::class, 'check'])->middleware('throttle:6,1');
    Route::post('/desktop/open-release', [App\Http\Controllers\DesktopUpdateController::class, 'openRelease'])->middleware('throttle:6,1');
});
use App\Models\User;

use App\Http\Controllers\AcademicYearController;

use App\Http\Controllers\DashboardController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\CampusController;
use App\Http\Controllers\CollegeController;
use App\Http\Controllers\ProgramController;
use App\Http\Controllers\MediaFileController;
use App\Http\Controllers\OfficeShiftController;
use App\Http\Controllers\DepartmentController;
use App\Http\Controllers\BiometricReportController;
use App\Http\Controllers\BiometricLogController;
use App\Http\Controllers\AppSettingController;
use App\Http\Controllers\MachineController;
use App\Http\Controllers\LicenseController;
use App\Http\Controllers\HolidayController;
use App\Http\Controllers\AttendanceAbsenceController;
use App\Http\Controllers\DailyAttendanceController;
use App\Http\Controllers\MonthlyAttendanceController;


// License routes — public so they can gate the app before login
Route::post('/license/status', [LicenseController::class, 'status']);
Route::post('/license/activate', [LicenseController::class, 'activate']);
Route::post('/license/deactivate', [LicenseController::class, 'deactivate'])->middleware('auth:sanctum');

#region ImageController
Route::post('/media/upload', [MediaFileController::class, 'upload']);
#endregion

Route::post('/dashboard/data', [DashboardController::class, 'index'])->middleware('auth:sanctum');


Route::post('/user', [UserController::class, 'user'])->middleware('auth:sanctum');
Route::post('/users', [UserController::class, 'index'])->middleware('auth:sanctum');
Route::post('/user/checkinout', [UserController::class, 'checkinout'])->middleware('auth:sanctum');
Route::post('/users/checkinouts', [UserController::class, 'checkinouts'])->middleware('auth:sanctum');
Route::post('/user/checkinout/override/store', [UserController::class, 'storeCheckinoutOverride'])->middleware('auth:sanctum');
Route::post('/user/checkinout/override/update', [UserController::class, 'updateCheckinoutOverride'])->middleware('auth:sanctum');
Route::post('/user/checkinout/override/delete', [UserController::class, 'deleteCheckinoutOverride'])->middleware('auth:sanctum');
Route::post('/user/import-dat/preview', [UserController::class, 'previewUserDatImport'])->middleware('auth:sanctum');
Route::post('/user/import-dat', [UserController::class, 'importUserDat'])->middleware('auth:sanctum');
Route::post('/user/import-biotemplate-dat/preview', [UserController::class, 'previewBiometricTemplateDatImport'])->middleware('auth:sanctum');
Route::post('/user/import-biotemplate-dat', [UserController::class, 'importBiometricTemplateDat'])->middleware('auth:sanctum');
Route::post('/report/biometric', [BiometricReportController::class, 'generate'])->middleware('auth:sanctum');
Route::post('/report/daily-attendance', [DailyAttendanceController::class, 'index'])->middleware('auth:sanctum');
Route::post('/report/monthly-attendance', [MonthlyAttendanceController::class, 'index'])->middleware('auth:sanctum');
Route::post('/attendance/absence/store', [AttendanceAbsenceController::class, 'store'])->middleware('auth:sanctum');
Route::post('/attendance/absence/delete', [AttendanceAbsenceController::class, 'delete'])->middleware('auth:sanctum');
Route::post('/biometric/logs', [BiometricLogController::class, 'index'])->middleware('auth:sanctum');
Route::post('/biometric/logs/delete', [BiometricLogController::class, 'delete'])->middleware('auth:sanctum');
Route::post('/biometric/logs/restore', [BiometricLogController::class, 'restore'])->middleware('auth:sanctum');
Route::post('/biometric/logs/deleted-for-day', [BiometricLogController::class, 'deletedForDay'])->middleware('auth:sanctum');
Route::post('/user/status/update', [UserController::class, 'updateStatus'])->middleware('auth:sanctum');
Route::post('/user/office-shift/update', [UserController::class, 'updateOfficeShift'])->middleware('auth:sanctum');
Route::post('/user/affiliation/update', [UserController::class, 'updateAffiliation'])->middleware('auth:sanctum');
Route::post('/office-shifts', [OfficeShiftController::class, 'index'])->middleware('auth:sanctum');
Route::post('/office-shift/store', [OfficeShiftController::class, 'store'])->middleware('auth:sanctum');
Route::post('/office-shift/update', [OfficeShiftController::class, 'update'])->middleware('auth:sanctum');
Route::post('/office-shift/delete', [OfficeShiftController::class, 'delete'])->middleware('auth:sanctum');
Route::post('/departments', [DepartmentController::class, 'index'])->middleware('auth:sanctum');
Route::post('/department/store', [DepartmentController::class, 'store'])->middleware('auth:sanctum');
Route::post('/department/update', [DepartmentController::class, 'update'])->middleware('auth:sanctum');
Route::post('/department/delete', [DepartmentController::class, 'delete'])->middleware('auth:sanctum');
Route::post('/colleges', [CollegeController::class, 'index'])->middleware('auth:sanctum');
Route::post('/college/store', [CollegeController::class, 'store'])->middleware('auth:sanctum');
Route::post('/college/update', [CollegeController::class, 'update'])->middleware('auth:sanctum');
Route::post('/college/delete', [CollegeController::class, 'delete'])->middleware('auth:sanctum');
Route::post('/holidays', [HolidayController::class, 'index'])->middleware('auth:sanctum');
Route::post('/holiday/store', [HolidayController::class, 'store'])->middleware('auth:sanctum');
Route::post('/holiday/update', [HolidayController::class, 'update'])->middleware('auth:sanctum');
Route::post('/holiday/delete', [HolidayController::class, 'delete'])->middleware('auth:sanctum');
Route::post('/machines', [MachineController::class, 'index'])->middleware('auth:sanctum');
Route::post('/machine/store', [MachineController::class, 'store'])->middleware('auth:sanctum');
Route::post('/machine/update', [MachineController::class, 'update'])->middleware('auth:sanctum');
Route::post('/machine/delete', [MachineController::class, 'delete'])->middleware('auth:sanctum');
Route::post('/machine/discover', [MachineController::class, 'discover'])->middleware('auth:sanctum');
Route::post('/machine/connect', [MachineController::class, 'testConnection'])->middleware('auth:sanctum');
Route::post('/machine/auto-sync-status', [MachineController::class, 'autoSyncStatus'])->middleware('auth:sanctum');
Route::post('/machine/sync-attendance', [MachineController::class, 'syncAttendance'])->middleware('auth:sanctum');
Route::post('/machine/attendance-download-progress', [MachineController::class, 'attendanceDownloadProgress'])->middleware('auth:sanctum');
Route::post('/machine/import-attendance-dat/preview', [MachineController::class, 'previewAttendanceDatImport'])->middleware('auth:sanctum');
Route::post('/machine/import-attendance-dat', [MachineController::class, 'importAttendanceDat'])->middleware('auth:sanctum');
Route::post('/machine/import-attendance-dat/progress', [MachineController::class, 'attendanceImportProgress'])->middleware('auth:sanctum');
Route::post('/machine/download-users', [MachineController::class, 'downloadUsers'])->middleware('auth:sanctum');
Route::post('/machine/download-users-progress', [MachineController::class, 'downloadUsersProgress'])->middleware('auth:sanctum');
Route::post('/machine/clear-attendance', [MachineController::class, 'clearAttendanceLogs'])->middleware('auth:sanctum');
Route::post('/machine/sync-user-templates', [MachineController::class, 'syncUserTemplates'])->middleware('auth:sanctum');
Route::post('/machine/push-users', [MachineController::class, 'pushUsersToMachine'])->middleware('auth:sanctum');
Route::post('/machine/push-user', [MachineController::class, 'pushSingleUserToMachine'])->middleware('auth:sanctum');
Route::post('/machine/enroll-fingerprint', [MachineController::class, 'enrollFingerprint'])->middleware('auth:sanctum');
Route::post('/machine/cancel-enrollment', [MachineController::class, 'cancelEnrollment'])->middleware('auth:sanctum');
Route::post('/machine/enroll-face', [MachineController::class, 'enrollFace'])->middleware('auth:sanctum');
Route::post('/machine/enrollment-face-status', [MachineController::class, 'enrollmentFaceStatus'])->middleware('auth:sanctum');
Route::post('/machine/enrollment-template-status', [MachineController::class, 'enrollmentTemplateStatus'])->middleware('auth:sanctum');
Route::match(['get', 'post'], '/settings/nfc', [AppSettingController::class, 'nfcFeatures'])->middleware('auth:sanctum');
Route::post('/settings', [AppSettingController::class, 'index'])->middleware('auth:sanctum');
Route::post('/settings/update', [AppSettingController::class, 'update'])->middleware('auth:sanctum');
Route::post('/settings/maintenance-patch', [AppSettingController::class, 'runMaintenancePatch'])->middleware('auth:sanctum');
Route::post('/settings/system-update', [AppSettingController::class, 'runSystemUpdate'])->middleware('auth:sanctum');
Route::post('/settings/attendance-daemon/status', [AppSettingController::class, 'attendanceDaemonStatus'])->middleware('auth:sanctum');
Route::post('/settings/attendance-daemon/install', [AppSettingController::class, 'installAttendanceDaemon'])->middleware('auth:sanctum');
Route::post('/settings/database/backup', [AppSettingController::class, 'backupDatabase'])->middleware('auth:sanctum');
Route::post('/settings/database/export', [AppSettingController::class, 'exportDatabase'])->middleware('auth:sanctum');
Route::post('/settings/database/import', [AppSettingController::class, 'importDatabase'])->middleware('auth:sanctum');
Route::post('/settings/database/auto-status', [AppSettingController::class, 'backupAutoStatus'])->middleware('auth:sanctum');
Route::post('/settings/database/auto-update', [AppSettingController::class, 'updateAutoBackup'])->middleware('auth:sanctum');
Route::post('/settings/database/auto-run', [AppSettingController::class, 'runAutoBackupNow'])->middleware('auth:sanctum');
Route::post('/settings/database/download', [AppSettingController::class, 'downloadBackupFile'])->middleware('auth:sanctum');
Route::post('/settings/database/delete', [AppSettingController::class, 'deleteBackupFile'])->middleware('auth:sanctum');
Route::post('/settings/database/restore', [AppSettingController::class, 'restoreBackupFile'])->middleware('auth:sanctum');
Route::post('/user/update', [UserController::class, 'update'])->middleware('auth:sanctum');
Route::post('/user/store', [UserController::class, 'store'])->middleware('auth:sanctum');
Route::post('/user/delete', [UserController::class, 'delete'])->middleware('auth:sanctum');

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/work-schedules', [\App\Http\Controllers\WorkScheduleController::class, 'index']);
    Route::post('/work-schedule/store', [\App\Http\Controllers\WorkScheduleController::class, 'store']);
    Route::post('/work-schedule/delete', [\App\Http\Controllers\WorkScheduleController::class, 'delete']);
    Route::post('/work-suspension/store', [\App\Http\Controllers\WorkScheduleController::class, 'storeSuspension']);
    Route::post('/work-suspension/delete', [\App\Http\Controllers\WorkScheduleController::class, 'deleteSuspension']);
});
