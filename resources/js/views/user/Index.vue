<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import Swal from "sweetalert2";
import 'sweetalert2/src/sweetalert2.scss'
import UserTable from './components/Table.vue'
import ModalUser from './components/Modal.vue'
import ModalDelete from '@/components/common/ModalDelete.vue'
import { PlusIcon } from '@/icons'
import Button from '@/components/ui/Button.vue'
import { useUserStore } from '@/store/UserStore'
import { useLoadingStore } from '@/store/LoadingStore'
import { useMachineStore } from '@/store/MachineStore'
import ImportUserDatModal from './components/ImportUserDatModal.vue'
import ImportBiometricTemplateDatModal from './components/ImportBiometricTemplateDatModal.vue'

import FingerprintEnrollModal from './components/FingerprintEnrollModal.vue'
import { useAuthStore } from '@/store/AuthStore'

const props = defineProps({
  web_layout: {
    type: Object,
    default: () => {},
  }
})

const authStore = useAuthStore();
const router = useRouter();

const loadingStore = useLoadingStore();
const { isLoading, text } = storeToRefs(loadingStore)

const userStore = useUserStore();
const { users, officeShifts, departments, colleges } = storeToRefs(userStore)
const machineStore = useMachineStore();
const { machines } = storeToRefs(machineStore)


const showFilters = ref(false)
const isUserAddModal = ref(false)
const isImportUserDatModal = ref(false)
const isImportBiometricTemplateDatModal = ref(false)
const isDeleteModal = ref(false)
const enrollModal    = ref({ open: false, user: null, machineId: null, machineName: '' })
const enrollLoading  = ref(false)
const enrollStatusText = ref('')
const enrollCompletedFingers = ref([])
const enrollActiveFinger = ref(null)
const enrollLastCompletedFinger = ref(null)
const enrollPollToken = ref(0)
const enrollRequestToken = ref(0)
let enrollAbortController = null
let enrollmentStartRequest = null
const enrollmentMayBeActive = ref(false)
const enrollmentClosing = ref(false)

const isEditUser = ref(false)
const saveError = ref('')
const search_user = ref('')
const user = ref({ name: '' })

const Toast = Swal.mixin({
  toast: true,
  position: "top-end",
  showConfirmButton: false,
  timer: 1500,
  timerProgressBar: true,
  didOpen: (toast) => {
    toast.onmouseenter = Swal.stopTimer;
    toast.onmouseleave = Swal.resumeTimer;
  }
});

onMounted(() => {
  userStore.loadUsers();
  machineStore.loadMachines();
})

const managedUsers = computed(() => users.value.filter((item) => item.id !== authStore.user.id))

var filteredUsers = computed(() => sortedUsers.value.filter((item) => {
  return (
    (
      (item.profile?.display_name || '')
      +" "+
      ((item.profile?.first_name || '') + ' ' + (item.profile?.last_name || '')).trim()
      +" "+
      (item.username || '')
      +" "+
      (item.email || '')
      +" "+
      (item.primary_contact?.value || '')
    ).toLowerCase().indexOf(search_user.value.toLowerCase()) > -1);
}))

var sortedUsers = computed(() => [...managedUsers.value].sort((a, b) => {
  if (a.name > b.name) return 1;
  if (a.name < b.name) return -1;
  return 0
}))

const userStats = computed(() => {
  const total = managedUsers.value.length
  const active = managedUsers.value.filter((item) => Number(item.status) === 1).length
  const withShift = managedUsers.value.filter((item) => item.office_shift_id !== null && item.office_shift_id !== undefined).length
  const withAffiliation = managedUsers.value.filter((item) => item.department_id || item.college_id).length

  return {
    total,
    active,
    withShift,
    withAffiliation,
  }
})

const toastResult = (message, icon)=>{
  Toast.fire({
        icon: icon,
        title: message
      });
}

const saveUser = async (event) => {
  saveError.value = '';
  isLoading.value = true;
  if (isEditUser.value) {
    text.value = 'Updating User..';
    var result = await userStore.updateUser(event);
    if (result.success) {
      toastResult('Updated Successfully', 'success');
      isUserAddModal.value = false;
    } else {
      saveError.value = result.data?.response?.data?.message || result.data?.message || 'Unable to update user. The changes could not be saved to the database.';
      toastResult('Unable to update user', 'error');
    }
  } else {
    text.value = 'Storing User..';
    var result = await userStore.storeUser(event);
    if (result.success) {
      toastResult('Stored Successfully', 'success');
      isUserAddModal.value = false;
    } else {
      saveError.value = result.data?.response?.data?.message || result.data?.message || 'Unable to create user. The user could not be saved to the database.';
      toastResult('Unable to create user', 'error');
    }
  }

  isLoading.value = false;
}

const addUser = () => {
  saveError.value = '';
  isUserAddModal.value = true;
  isEditUser.value = false;
  user.value = {
    name: '',
    display_name: '',
    first_name: '',
    middle_name: '',
    last_name: '',
    name_extension: '',
    dob: '',
    gender: '',
    image: '',
    thumbnail: '',
    contact_type: '',
    contact_value: '',
    contacts: [{ id: null, type: 'mobile', value: '', is_primary: true }],
    address_label: '',
    address1: '',
    address2: '',
    barangay: '',
    municipality: '',
    province: '',
    zipcode: '',
    addresses: [{ id: null, label: 'home', address1: '', address2: '', barangay: '', municipality: '', province: '', zipcode: '', is_primary: true }],
    email: '',
    status: 1,
    role: 0,
    office_shift_id: null,
    department_id: null,
    college_id: null,
    password: '',
  }
}

const openImportUserDatModal = () => {
  isImportUserDatModal.value = true
}

const openImportBiometricTemplateDatModal = () => {
  isImportBiometricTemplateDatModal.value = true
}

const handleUserDatImported = async (result) => {
  await userStore.loadUsers()
  isImportUserDatModal.value = false

  const summary = result?.summary || {}
  await Swal.fire({
    icon: 'success',
    title: 'Import Completed',
    html: `<div class="space-y-1 text-left text-sm text-slate-600">
      <p>Processed: <strong>${summary.processed ?? 0}</strong></p>
      <p>Created users: <strong>${summary.created_users ?? 0}</strong></p>
      <p>Updated users: <strong>${summary.updated_users ?? 0}</strong></p>
      <p>Created userinfo: <strong>${summary.created_userinfo ?? 0}</strong></p>
      <p>Updated userinfo: <strong>${summary.updated_userinfo ?? 0}</strong></p>
      <p>Skipped existing: <strong>${summary.skipped_existing ?? 0}</strong></p>
    </div>`,
    confirmButtonText: 'OK',
  })
}

const handleBiometricTemplateDatImported = async (result) => {
  isImportBiometricTemplateDatModal.value = false

  const summary = result?.summary || {}
  await Swal.fire({
    icon: 'success',
    title: 'Template Import Completed',
    html: `<div class="space-y-1 text-left text-sm text-slate-600">
      <p>Processed: <strong>${summary.processed ?? 0}</strong></p>
      <p>Created templates: <strong>${summary.created_templates ?? 0}</strong></p>
      <p>Updated templates: <strong>${summary.updated_templates ?? 0}</strong></p>
      <p>Skipped existing: <strong>${summary.skipped_existing ?? 0}</strong></p>
      <p>Skipped missing user: <strong>${summary.skipped_missing_user ?? 0}</strong></p>
    </div>`,
    confirmButtonText: 'OK',
  })
}

const editUser = (event) => {

  isUserAddModal.value = true;
  isEditUser.value = true;
  user.value = {
    id: event.id,
    name: event.name,
    email: event.email,
    username: event.username || '',
    role: event.role,
    status: Number(event.status),
    office_shift_id: event.office_shift_id ?? null,
    department_id: event.department_id ?? null,
    college_id: event.college_id ?? null,
    password: '',
    display_name: event.profile?.display_name || '',
    first_name: event.profile?.first_name || '',
    middle_name: event.profile?.middle_name || '',
    last_name: event.profile?.last_name || '',
    name_extension: event.profile?.name_extension || '',
    dob: event.profile?.dob || '',
    gender: event.profile?.gender || '',
    image: event.profile?.image || '',
    thumbnail: event.profile?.thumbnail || '',
    contact_type: event.primary_contact?.type || '',
    contact_value: event.primary_contact?.value || '',
    contacts: event.contacts?.length ? JSON.parse(JSON.stringify(event.contacts)) : [{ id: null, type: 'mobile', value: '', is_primary: true }],
    address_label: event.primary_address?.label || '',
    address1: event.primary_address?.address1 || '',
    address2: event.primary_address?.address2 || '',
    barangay: event.primary_address?.barangay || '',
    municipality: event.primary_address?.municipality || '',
    province: event.primary_address?.province || '',
    zipcode: event.primary_address?.zipcode || '',
    addresses: event.addresses?.length ? JSON.parse(JSON.stringify(event.addresses)) : [{ id: null, label: 'home', address1: '', address2: '', barangay: '', municipality: '', province: '', zipcode: '', is_primary: true }],
  };
}

const viewUser = (event) => {
  router.push({ name: 'UserView', params: { id: event.id } });
}

const deleteUserPop = (event) => {
  isDeleteModal.value = true;
  user.value = event;
}

const deleteUser = async (event) => {
  isDeleteModal.value = false;
  isLoading.value = true;
  text.value = 'Deleting User..';
  var result = await userStore.deleteUser(event);
  if (result.success) {
      toastResult('Remove Successfully');
    } else {
      toastResult('Unable to delete user', 'error');
  }

  isLoading.value = false;
}

const updateUserStatus = async (payload) => {
  const result = await userStore.updateUserStatus(payload)
  toastResult(result.success ? 'Status updated' : 'Unable to update status', result.success ? 'success' : 'error')
}

const updateOfficeShift = async (payload) => {
  const result = await userStore.updateUserOfficeShift(payload);
  if (result.success) {
    toastResult('Office shift updated', 'success');
  } else {
    toastResult('Unable to update office shift', 'error');
  }
}

const updateUserAffiliation = async (payload) => {
  const result = await userStore.updateUserAffiliation(payload);
  if (result.success) {
    toastResult('Department/College updated', 'success');
  } else {
    toastResult('Unable to update department/college', 'error');
  }
}

const ensureMachinesLoaded = async () => {
  if (machines.value.length) {
    return true;
  }

  const result = await machineStore.loadMachines();
  if (result?.success) {
    return true;
  }

  await Swal.fire({
    icon: 'error',
    title: 'Unable to Load Machines',
    text: result?.data?.response?.data?.message || 'Please check machine setup and try again.',
    confirmButtonText: 'OK',
  })

  return false;
}

const buildMachineLabel = (machine) => {
  return `${machine.MachineAlias || 'Machine'}${machine.IP ? ` (${machine.IP})` : ''}`
}

const LAST_UPLOAD_MACHINES_KEY = 'user-machine-upload-selection'

const getRememberedUploadMachineIds = () => {
  try {
    const raw = localStorage.getItem(LAST_UPLOAD_MACHINES_KEY)
    if (!raw) {
      return []
    }

    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.map((value) => Number(value)).filter((value) => !Number.isNaN(value)) : []
  } catch {
    return []
  }
}

const rememberUploadMachineIds = (machineIds) => {
  try {
    localStorage.setItem(LAST_UPLOAD_MACHINES_KEY, JSON.stringify(machineIds))
  } catch {
    // best-effort only
  }
}

const chooseMachineAction = async (selectedUser) => {
  const actions = [
    {
      value: 'fingerprint',
      title: 'Register Fingerprint',
      description: 'Start fingerprint enrollment on a selected biometric machine.',
      badge: 'Enroll',
    },
    {
      value: 'upload',
      title: 'Upload User + Template',
      description: 'Send the user profile and saved biometric templates to one or more machines.',
      badge: 'Sync',
    },
    {
      value: 'face',
      title: 'Register Face',
      description: 'Start face registration and wait for the saved face template.',
      badge: 'Capture',
    },
    {
      value: 'nfc',
      title: 'Enroll NFC Card',
      description: 'Assign an NFC card UID to this user using the NFC reader registry.',
      badge: 'Card',
    },
  ]

  const actionHtml = actions.map((action, index) => `
    <label class="machine-action-card ${index === 0 ? 'is-selected' : ''}" data-machine-action-card>
      <input type="radio" name="machine-action" value="${action.value}" ${index === 0 ? 'checked' : ''} />
      <span class="machine-action-mark"></span>
      <span class="machine-action-copy">
        <span class="machine-action-title">${action.title}</span>
        <span class="machine-action-description">${action.description}</span>
      </span>
      <span class="machine-action-badge">${action.badge}</span>
    </label>
  `).join('')

  return Swal.fire({
    title: 'Choose Machine Action',
    html: `
      <div class="machine-action-dialog">
        <p class="machine-action-subtitle">Select what you want to do for <strong>${selectedUser.name}</strong>.</p>
        <div class="machine-action-list">${actionHtml}</div>
      </div>
    `,
    showCancelButton: true,
    confirmButtonText: 'Continue',
    cancelButtonText: 'Cancel',
    focusConfirm: false,
    customClass: {
      popup: 'machine-action-popup',
      title: 'machine-action-heading',
      confirmButton: 'machine-action-confirm',
      cancelButton: 'machine-action-cancel',
      actions: 'machine-action-buttons',
    },
    didOpen: () => {
      const cards = Array.from(document.querySelectorAll('[data-machine-action-card]'))
      cards.forEach((card) => {
        card.addEventListener('click', () => {
          cards.forEach((item) => item.classList.remove('is-selected'))
          card.classList.add('is-selected')
        })
      })
    },
    preConfirm: () => {
      const value = document.querySelector('input[name="machine-action"]:checked')?.value
      if (!value) {
        Swal.showValidationMessage('Select a machine action.')
        return false
      }

      return value
    },
  })
}

const chooseUploadMachines = async (selectedUser, availableMachines) => {
  const rememberedMachineIds = getRememberedUploadMachineIds()
  const machineHtml = availableMachines.map((machine) => {
    const inputId = `machine-upload-${machine.ID}`
    const isChecked = rememberedMachineIds.includes(Number(machine.ID))
    const checked = isChecked ? 'checked' : ''
    const meta = [
      machine.IP ? `IP ${machine.IP}` : null,
      machine.Port ? `Port ${machine.Port}` : null,
      machine.SerialNumber ? `SN ${machine.SerialNumber}` : null,
    ].filter(Boolean).join(' · ')

    return `
      <label for="${inputId}" class="machine-action-card ${isChecked ? 'is-selected' : ''}" data-upload-machine-card>
        <input id="${inputId}" type="checkbox" value="${machine.ID}" ${checked} />
        <span class="machine-action-checkmark"></span>
        <span class="machine-action-copy">
          <span class="machine-action-title">${buildMachineLabel(machine)}</span>
          <span class="machine-action-description">${meta || 'Upload this user and saved template rows.'}</span>
        </span>
        <span class="machine-action-badge">Upload</span>
      </label>
    `
  }).join('')

  return Swal.fire({
    title: 'Select Upload Machines',
    html: `
      <div class="machine-action-dialog">
        <p class="machine-action-subtitle">Choose one or more machines for <strong>${selectedUser.name}</strong>.</p>
        <label for="upload-machine-select-all" class="machine-action-select-all">
          <input id="upload-machine-select-all" type="checkbox" />
          <span class="machine-action-checkmark"></span>
          <span class="machine-action-select-all-copy">
            <span>Select All</span>
            <small>Toggle every available upload target</small>
          </span>
        </label>
        <div id="upload-machine-list" class="machine-action-list machine-action-scroll">${machineHtml}</div>
      </div>
    `,
    showCancelButton: true,
    confirmButtonText: 'Upload Selected Machines',
    cancelButtonText: 'Cancel',
    focusConfirm: false,
    customClass: {
      popup: 'machine-action-popup',
      title: 'machine-action-heading',
      confirmButton: 'machine-action-confirm',
      cancelButton: 'machine-action-cancel',
      actions: 'machine-action-buttons',
    },
    didOpen: () => {
      const selectAll = document.getElementById('upload-machine-select-all')
      const checkboxes = Array.from(document.querySelectorAll('#upload-machine-list input[type="checkbox"]'))
      const cards = Array.from(document.querySelectorAll('[data-upload-machine-card]'))

      const syncCards = () => {
        cards.forEach((card) => {
          const input = card.querySelector('input[type="checkbox"]')
          card.classList.toggle('is-selected', Boolean(input?.checked))
        })
      }

      const syncSelectAll = () => {
        const checkedCount = checkboxes.filter((input) => input.checked).length
        if (selectAll) {
          selectAll.checked = checkedCount > 0 && checkedCount === checkboxes.length
          selectAll.indeterminate = checkedCount > 0 && checkedCount < checkboxes.length
          selectAll.closest('.machine-action-select-all')?.classList.toggle('is-selected', checkedCount > 0)
        }
        syncCards()
      }

      if (selectAll) {
        selectAll.addEventListener('change', (event) => {
          const checked = Boolean(event.target?.checked)
          checkboxes.forEach((input) => {
            input.checked = checked
          })
          syncSelectAll()
        })
      }

      checkboxes.forEach((input) => {
        input.addEventListener('change', syncSelectAll)
      })

      syncSelectAll()
    },
    preConfirm: () => {
      const selectedMachineIds = Array.from(document.querySelectorAll('#upload-machine-list input[type="checkbox"]:checked'))
        .map((input) => Number(input.value))
        .filter((value) => !Number.isNaN(value))

      if (!selectedMachineIds.length) {
        Swal.showValidationMessage('Select at least one machine.')
        return false
      }

      rememberUploadMachineIds(selectedMachineIds)

      return selectedMachineIds
    },
  })
}

const chooseRegisterMachine = async (selectedUser, availableMachines, registrationType = 'fingerprint') => {
  const registrationLabel = registrationType === 'face' ? 'face registration' : 'fingerprint registration'
  const machineHtml = availableMachines.map((machine, index) => {
    const label = buildMachineLabel(machine)
    const isFirst = index === 0
    const meta = [
      machine.IP ? `IP ${machine.IP}` : null,
      machine.Port ? `Port ${machine.Port}` : null,
      machine.SerialNumber ? `SN ${machine.SerialNumber}` : null,
    ].filter(Boolean).join(' · ')

    return `
      <label class="machine-action-card ${isFirst ? 'is-selected' : ''}" data-machine-card>
        <input type="radio" name="registration-machine" value="${machine.ID}" ${isFirst ? 'checked' : ''} />
        <span class="machine-action-mark"></span>
        <span class="machine-action-copy">
          <span class="machine-action-title">${label}</span>
          <span class="machine-action-description">${meta || 'Ready for registration'}</span>
        </span>
        <span class="machine-action-badge">${registrationType === 'face' ? 'Face' : 'Finger'}</span>
      </label>
    `
  }).join('')

  return Swal.fire({
    title: 'Select Registration Machine',
    html: `
      <div class="machine-action-dialog">
        <p class="machine-action-subtitle">Choose one biometric device for ${registrationLabel} of <strong>${selectedUser.name}</strong>.</p>
        <div class="machine-action-list">${machineHtml}</div>
      </div>
    `,
    showCancelButton: true,
    confirmButtonText: 'Continue',
    cancelButtonText: 'Cancel',
    focusConfirm: false,
    customClass: {
      popup: 'machine-action-popup',
      title: 'machine-action-heading',
      confirmButton: 'machine-action-confirm',
      cancelButton: 'machine-action-cancel',
      actions: 'machine-action-buttons',
    },
    didOpen: () => {
      const cards = Array.from(document.querySelectorAll('[data-machine-card]'))
      cards.forEach((card) => {
        card.addEventListener('click', () => {
          cards.forEach((item) => item.classList.remove('is-selected'))
          card.classList.add('is-selected')
        })
      })
    },
    preConfirm: () => {
      const value = document.querySelector('input[name="registration-machine"]:checked')?.value
      if (!value) {
        Swal.showValidationMessage('Target machine is required.')
        return false
      }

      return Number(value)
    },
  })
}

const uploadUserToMachines = async (selectedUser, selectedMachineIds, availableMachines) => {
  const uploadResults = []

  Swal.fire({
    title: 'Uploading User',
    html: `<p class="text-sm text-gray-600">Uploading <strong>${selectedUser.name}</strong> to ${selectedMachineIds.length} machine(s)...</p>`,
    allowOutsideClick: false,
    allowEscapeKey: false,
    didOpen: () => {
      Swal.showLoading()
    },
  })

  for (const machineId of selectedMachineIds) {
    const response = await machineStore.pushUser({
      user_id: selectedUser.id,
      machine_id: machineId,
      include_templates: true,
      prepare_registration: false,
    })

    const machine = availableMachines.find((item) => item.ID === machineId)

    uploadResults.push({
      machineId,
      machineName: machine ? buildMachineLabel(machine) : `Machine ${machineId}`,
      success: response.success,
      payload: response.success ? (response.data || {}) : null,
      error: response.success ? null : (response?.data?.response?.data?.message || 'Unable to complete the machine action.'),
    })
  }

  Swal.close()

  const successResults = uploadResults.filter((item) => item.success)
  const failedResults = uploadResults.filter((item) => !item.success)

  const successHtml = successResults.length
    ? successResults.map((item) => {
        const uploadedTemplates = item.payload?.templates_uploaded ?? 0
        const copiedTemplates = item.payload?.templates_copied ?? 0
        const attemptedTemplates = item.payload?.templates_upload_attempted ?? 0
        return `
          <div class="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-3">
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="font-semibold text-emerald-900">${item.machineName}</p>
                <p class="text-xs text-emerald-700">User info uploaded successfully.</p>
              </div>
              <span class="rounded-full bg-emerald-600 px-2 py-1 text-xs font-bold text-white">OK</span>
            </div>
            <div class="mt-3 grid grid-cols-3 gap-2 text-center">
              <div class="rounded-md bg-white px-2 py-2">
                <p class="text-[10px] uppercase tracking-wide text-slate-500">Written</p>
                <p class="text-lg font-extrabold text-emerald-700">${uploadedTemplates}</p>
              </div>
              <div class="rounded-md bg-white px-2 py-2">
                <p class="text-[10px] uppercase tracking-wide text-slate-500">Attempted</p>
                <p class="text-lg font-extrabold text-slate-700">${attemptedTemplates}</p>
              </div>
              <div class="rounded-md bg-white px-2 py-2">
                <p class="text-[10px] uppercase tracking-wide text-slate-500">Copied</p>
                <p class="text-lg font-extrabold text-slate-700">${copiedTemplates}</p>
              </div>
            </div>
          </div>
        `
      }).join('')
    : ''

  const failedHtml = failedResults.length
    ? failedResults.map((item) => `
        <div class="rounded-lg border border-red-200 bg-red-50 px-3 py-3">
          <p class="font-semibold text-red-900">${item.machineName}</p>
          <p class="mt-1 text-xs text-red-700">${item.error}</p>
        </div>
      `).join('')
    : ''

  await Swal.fire({
    icon: failedResults.length ? (successResults.length ? 'warning' : 'error') : 'success',
    title: failedResults.length ? 'Upload Finished With Issues' : 'User Uploaded',
    html: `
      <div class="space-y-3 text-left text-sm text-gray-600">
          <p><strong>${selectedUser.name}</strong> ${successResults.length ? 'uploaded to ' + successResults.length + ' machine(s).' : 'was not uploaded to any machine.'}</p>
        ${successResults.length ? `<div><p class="font-semibold text-emerald-700">Successful uploads</p><div class="mt-2 space-y-2">${successHtml}</div></div>` : ''}
        ${failedResults.length ? `<div><p class="font-semibold text-red-700">Failed uploads</p><div class="mt-2 space-y-2">${failedHtml}</div></div>` : ''}
      </div>
    `,
    confirmButtonText: 'OK',
  })
}

const enrollNfcCard = async (selectedUser) => {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
  const classes = { popup: 'machine-action-popup nfc-enrollment-popup', title: 'machine-action-heading', confirmButton: 'machine-action-confirm', cancelButton: 'machine-action-cancel', actions: 'machine-action-buttons' }
  try {
    while (true) {
      const { data } = await axios.get('/api/nfc/overview', { params: { selected_user_id: selectedUser.id } })
      const owner = data.users.find(user => Number(user.id) === Number(selectedUser.id))
      if (!owner) throw new Error('Only active users can enroll an NFC card.')
      const cards = data.user_cards || []
      let action = { type: 'new' }
      const list = await Swal.fire({
        title: '<span>Registered UIDs</span>', width: 620, customClass: { ...classes, title: 'machine-action-heading nfc-list-heading' },
        html: '<div class="machine-action-dialog"><p>Cards registered to <strong>' + escape(owner.name) + '</strong>.</p><div class="nfc-uid-list">' + (cards.length ? cards.map(row => '<div class="nfc-card-row"><div><strong>' + escape(row.uid) + '</strong><span class="nfc-card-state ' + (row.enabled ? 'is-enabled' : 'is-disabled') + '">' + (row.enabled ? 'Enabled' : 'Disabled') + '</span></div><div class="nfc-row-actions"><button type="button" data-edit="' + row.id + '">Edit</button><button type="button" data-delete="' + row.id + '">Delete</button></div></div>').join('') : '<p>No NFC cards registered yet.</p>') + '</div></div>',
        showCancelButton: true, confirmButtonText: 'Enroll a card', cancelButtonText: 'Close',
        didOpen: () => {
          const enrollButton = Swal.getConfirmButton()
          enrollButton.classList.add('nfc-header-enroll')
          Swal.getTitle().appendChild(enrollButton)
          Swal.getHtmlContainer().onclick = event => {
            const button = event.target.closest('[data-edit], [data-delete]')
            if (!button) return
            const row = cards.find(card => Number(card.id) === Number(button.dataset.edit || button.dataset.delete))
            if (!row) return
            action = { type: button.dataset.edit ? 'edit' : 'delete', row }
            Swal.clickConfirm()
          }
        },
      })
      if (!list.isConfirmed) return
      if (action.type === 'delete') {
        const confirm = await Swal.fire({ icon: 'warning', title: 'Delete NFC card?', text: 'Remove ' + action.row.uid + ' from this user?', showCancelButton: true, confirmButtonText: 'Delete card', confirmButtonColor: '#b91c1c', focusCancel: true })
        if (confirm.isConfirmed) {
          try {
            await axios.post('/api/nfc/delete-card', { id: action.row.id, user_id: owner.id })
            await Swal.fire({ icon: 'success', title: 'Card deleted', confirmButtonColor: '#0f766e' })
          } catch (error) { await Swal.fire({ icon: 'error', title: 'Unable to delete card', text: error.response?.data?.message || 'Please try again.' }) }
        }
        continue
      }
      const row = action.row
      const capturedUid = router.currentRoute.value.query.nfc_uid
      const recent = [...new Set(data.scans.data.filter(scan => scan.result === 'unknown_card').map(scan => scan.uid))]
      const form = await Swal.fire({
        title: row ? 'Edit NFC Card' : 'Enroll NFC Card', width: 540, customClass: classes,
        html: '<div class="machine-action-dialog"><p>Card for <strong>' + escape(owner.name) + '</strong>.</p><label for="nfc-enroll-uid">Card UID</label><input id="nfc-enroll-uid" class="swal2-input" list="nfc-recent-uids" value="' + escape(row?.uid || (typeof capturedUid === 'string' ? capturedUid : '')) + '" placeholder="04AABBCC112233" autocomplete="off" maxlength="40" style="width:100%;margin:12px 0" /><datalist id="nfc-recent-uids">' + recent.map(uid => '<option value="' + escape(uid) + '"></option>').join('') + '</datalist><label class="nfc-enable-switch"><input id="nfc-card-enabled" type="checkbox" role="switch"' + (!row || row.enabled ? ' checked' : '') + ' /><span class="nfc-switch-track"></span><span>Card enabled</span></label><label class="nfc-enable-switch" style="margin-top:16px"><input id="nfc-sms-enabled" type="checkbox" role="switch"' + (owner.sms_enabled ? ' checked' : '') + ' /><span class="nfc-switch-track"></span><span>Enable SMS for this user</span></label><label for="nfc-sms-contact" style="display:block;margin-top:12px">Registered SMS recipient</label><select id="nfc-sms-contact" class="swal2-select" style="width:100%;margin:8px 0"><option value="">Choose a contact</option>' + (owner.contacts || []).map(contact => '<option value="' + Number(contact.id) + '"' + (Number(owner.contact_id) === Number(contact.id) ? ' selected' : '') + '>' + escape(contact.type) + ': ' + escape(contact.value) + '</option>').join('') + '</select><p class="machine-action-description">SMS preferences apply to all cards for this user. Choose a registered contact in international format.</p></div>',
        showCancelButton: true, confirmButtonText: row ? 'Save changes' : 'Enroll card', cancelButtonText: 'Back to list', showLoaderOnConfirm: true,
        allowOutsideClick: () => !Swal.isLoading(),
        didOpen: () => document.getElementById('nfc-enroll-uid').focus(),
        preConfirm: async () => {
          const uid = document.getElementById('nfc-enroll-uid').value.toUpperCase().replace(/[\s:-]/g, '')
          if (!/^(?:[0-9A-F]{8}|[0-9A-F]{14}|[0-9A-F]{20})$/.test(uid)) { Swal.showValidationMessage('Enter a 4, 7, or 10 byte hexadecimal card UID.'); return false }
          const smsEnabled = document.getElementById('nfc-sms-enabled').checked
          const contactId = Number(document.getElementById('nfc-sms-contact').value) || null
          const contact = (owner.contacts || []).find(item => Number(item.id) === contactId)
          if (smsEnabled && (!contact || !/^\+[1-9][0-9]{6,14}$/.test(contact.value))) { Swal.showValidationMessage('Choose a registered contact in international format before enabling SMS.'); return false }
          try {
            await axios.post('/api/nfc/card', { id: row?.id || null, uid, user_id: owner.id, enabled: document.getElementById('nfc-card-enabled').checked, sms_enabled: smsEnabled, contact_id: contactId })
            return true
          } catch (error) { Swal.showValidationMessage(error.response?.data?.message || 'Unable to save card.'); return false }
        },
      })
      if (form.isConfirmed) {
        if (typeof capturedUid === 'string') { const { nfc_uid, ...query } = router.currentRoute.value.query; await router.replace({ query }) }
        await Swal.fire({ icon: 'success', title: row ? 'Card updated' : 'Card enrolled', confirmButtonColor: '#0f766e' })
      }
    }
  } catch (error) { await Swal.fire({ icon: 'error', title: 'NFC enrollment unavailable', text: error.response?.data?.message || error.message || 'Unable to load NFC settings.' }) }
}

const openMachineAction = async (selectedUser) => {
  const actionResult = await chooseMachineAction(selectedUser)
  if (!actionResult.isConfirmed) return
  const selectedAction = actionResult.value
  if (selectedAction === 'nfc') {
    await enrollNfcCard(selectedUser)
    return
  }
  const hasMachines = await ensureMachinesLoaded();
  if (!hasMachines) {
    return;
  }

  const availableMachines = machines.value.filter((machine) => {
    return Boolean(machine?.ID) && machine?.Enabled !== false;
  })

  if (!availableMachines.length) {
    await Swal.fire({
      icon: 'warning',
      title: 'No Available Machines',
      text: 'Add and enable at least one biometric machine first.',
      confirmButtonText: 'OK',
    })
    return;
  }


  // Register Fingerprint — open the finger-selection modal instead of a direct API call
  if (selectedAction === 'fingerprint') {
    const machineResult = await chooseRegisterMachine(selectedUser, availableMachines, 'fingerprint')

    if (machineResult.isDismissed) {
      return
    }

    const machineId = Number(machineResult.value)
    if (Number.isNaN(machineId)) {
      return
    }

    const machine = machines.value.find(m => m.ID === machineId)
    enrollPollToken.value += 1
    enrollStatusText.value = ''
    enrollCompletedFingers.value = []
    enrollActiveFinger.value = null
    enrollLastCompletedFinger.value = null
    enrollModal.value = {
      open:        true,
      user:        selectedUser,
      machineId:   machineId,
      machineName: machine?.MachineAlias || 'Selected Machine',
    }

    const modalToken = enrollPollToken.value
    loadExistingEnrolledFingers({
      userId: selectedUser.id,
      machineId,
      token: modalToken,
    })
    return;
  }

  if (selectedAction === 'face') {
    const machineResult = await chooseRegisterMachine(selectedUser, availableMachines, 'face')

    if (machineResult.isDismissed) {
      return
    }

    const machineId = Number(machineResult.value)
    if (Number.isNaN(machineId)) {
      return
    }

    Swal.fire({
      title: 'Starting Face Registration',
      html: `<p class="text-sm text-gray-600">Triggering face registration for <strong>${selectedUser.name}</strong>...</p>`,
      allowOutsideClick: false,
      allowEscapeKey: false,
      didOpen: () => {
        Swal.showLoading()
      },
    })

    const response = await machineStore.enrollFace({
      user_id: selectedUser.id,
      machine_id: machineId,
    })

    Swal.close()

    if (!response.success) {
      await Swal.fire({
        icon: 'error',
        title: 'Face Registration Failed',
        text: response?.data?.response?.data?.message || 'Unable to trigger face registration on the selected machine.',
        confirmButtonText: 'OK',
      })
      return
    }

    const payload = response.data || {}

    const captureResult = await Swal.fire({
      icon: 'info',
      title: 'Complete Face Capture',
      html: `<div class="space-y-2 text-left text-sm text-gray-600">
        <p><strong>User:</strong> ${selectedUser.name}</p>
        <p><strong>Machine:</strong> ${payload?.machine?.name || 'Selected Machine'}</p>
        <p>${payload.instructions || 'Follow the machine prompts to complete face capture.'}</p>
        <p>The app will not check the machine until you confirm capture is finished.</p>
      </div>`,
      confirmButtonText: 'I Finished Face Capture',
      cancelButtonText: 'Close',
      showCancelButton: true,
      allowOutsideClick: false,
      allowEscapeKey: false,
    })

    if (captureResult.isDismissed) {
      return
    }

    Swal.fire({
      title: 'Checking Saved Face Template',
      html: `<div class="space-y-2 text-left text-sm text-gray-600">
        <p>Checking whether the face template was saved locally.</p>
        <p>The app will poll lightly and only contact the machine occasionally.</p>
      </div>`,
      allowOutsideClick: false,
      allowEscapeKey: false,
      didOpen: () => {
        Swal.showLoading()
      },
    })

    const waitResult = await waitForFaceTemplateSaved({
      userId: selectedUser.id,
      machineId,
      timeoutMs: 5000,
      initialDelayMs: 5000,
      pollIntervalMs: 12000,
      remotePullEvery: 2,
    })

    Swal.close()

    if (!waitResult.found) {
      await Swal.fire({
        icon: 'warning',
        title: 'Face Capture Triggered',
        html: `<div class="space-y-2 text-left text-sm text-gray-600">
          <p><strong>User:</strong> ${selectedUser.name}</p>
          <p><strong>Machine:</strong> ${payload?.machine?.name || 'Selected Machine'}</p>
          <p>Face registration was triggered, but the face template is not in local table yet.</p>
          <p>Please complete the capture on the device, then try again if needed.</p>
        </div>`,
        confirmButtonText: 'OK',
      })
      return
    }

    const saved = waitResult.data || {}
    await Swal.fire({
      icon: 'success',
      title: 'Face Registration Success',
      html: `<div class="space-y-2 text-left text-sm text-gray-600">
        <p><strong>User:</strong> ${selectedUser.name}</p>
        <p><strong>Machine:</strong> ${payload?.machine?.name || 'Selected Machine'}</p>
        <p>${saved.message || 'Face template saved in local template table.'}</p>
        <p><strong>Template Slot:</strong> ${saved?.template?.backup_number ?? '-'}</p>
        <p>${payload.instructions || 'Follow the machine prompts to complete face capture.'}</p>
      </div>`,
      confirmButtonText: 'OK',
    })

    return
  }

  const uploadResult = await chooseUploadMachines(selectedUser, availableMachines)

  if (uploadResult.isDismissed) {
    return;
  }

  await uploadUserToMachines(selectedUser, uploadResult.value || [], availableMachines)
}

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

const loadExistingEnrolledFingers = async ({ userId, machineId, token }) => {
  // Local-only checks avoid repeated device reads when opening the modal.
  const supportedFingerIds = [0, 1, 2, 3, 4, 5, 6, 7, 8]

  const checks = await Promise.allSettled(
    supportedFingerIds.map(async (fingerId) => {
      const status = await machineStore.enrollmentTemplateStatus({
        user_id: userId,
        machine_id: machineId,
        finger_id: fingerId,
        local_only: true,
      })

      return { fingerId, found: Boolean(status.success && status?.data?.found) }
    })
  )

  if (token !== enrollPollToken.value || !enrollModal.value.open) {
    return
  }

  const savedFingerIds = checks
    .filter((item) => item.status === 'fulfilled' && item.value.found)
    .map((item) => item.value.fingerId)

  enrollCompletedFingers.value = savedFingerIds

  if (savedFingerIds.length > 0) {
    enrollStatusText.value = `Loaded ${savedFingerIds.length} previously registered finger(s) from template table.`
  } else {
    enrollStatusText.value = 'No saved fingerprint templates found yet for this user in the template table.'
  }
}

const waitForTemplateSaved = async ({ userId, machineId, fingerId, token, signal, timeoutMs = 60000 }) => {
  const startedAt = Date.now()
  let lastPullError = null

  // Give the device time to finish its three-scan workflow and leave capture
  // mode before opening a second connection to download the template.
  await sleep(10000)

  while (Date.now() - startedAt < timeoutMs) {
    if (token !== enrollPollToken.value || !enrollModal.value.open) {
      return { cancelled: true }
    }

    const status = await machineStore.enrollmentTemplateStatus({
      user_id: userId,
      machine_id: machineId,
      finger_id: fingerId,
    }, {
      signal,
      timeout: 12000,
    })

    if (status.success && status?.data?.found) {
      return { found: true, data: status.data }
    }

    if (status.success && status?.data?.pull_error) {
      lastPullError = status.data.pull_error
    }

    // Keep the message from looking frozen if the scan actually failed or
    // was dismissed on the device instead of completing.
    const elapsedMs = Date.now() - startedAt
    if (token === enrollPollToken.value && enrollModal.value.open) {
      enrollStatusText.value = elapsedMs > 20000
        ? 'Still waiting for the template to appear. If the scan failed or was cancelled on the device, press Cancel and try this finger again.'
        : 'Enrollment started. Waiting for template to be saved in local database...'
    }

    await sleep(5000)
  }

  return { found: false, pullError: lastPullError }
}

const waitForFaceTemplateSaved = async ({
  userId,
  machineId,
  timeoutMs = 240000,
  initialDelayMs = 30000,
  pollIntervalMs = 10000,
  remotePullEvery = 3,
}) => {
  const startedAt = Date.now()
  let pollCount = 0

  if (initialDelayMs > 0) {
    await sleep(initialDelayMs)
  }

  while (Date.now() - startedAt < timeoutMs) {
    pollCount += 1
    const shouldPullFromDevice = pollCount % remotePullEvery === 0
    const status = await machineStore.enrollmentFaceStatus({
      user_id: userId,
      machine_id: machineId,
      local_only: !shouldPullFromDevice,
    })

    if (status.success && status?.data?.found) {
      return { found: true, data: status.data }
    }

    await sleep(pollIntervalMs)
  }

  return { found: false }
}

const handleEnrollConfirm = async ({ fingerId, duress }) => {
  const { user, machineId, machineName } = enrollModal.value
  if (!user || !machineId || enrollLoading.value) return

  enrollPollToken.value += 1
  const pollToken = enrollPollToken.value
  enrollRequestToken.value += 1
  const requestToken = enrollRequestToken.value
  enrollAbortController?.abort()
  enrollLoading.value    = true
  enrollActiveFinger.value = fingerId
  enrollStatusText.value = 'Triggering enrollment on the machine...'
  // Clear any stale "Registration Finished" banner from a previous attempt
  // (e.g. re-enrolling the same finger without re-selecting it first).
  enrollLastCompletedFinger.value = null

  enrollmentMayBeActive.value = true
  enrollAbortController = new AbortController()
  enrollmentStartRequest = machineStore.enrollFingerprint({
    user_id:   user.id,
    machine_id: machineId,
    finger_id:  fingerId,
  }, {
    signal: enrollAbortController.signal,
    timeout: 12000,
  })
  const response = await enrollmentStartRequest
  enrollmentStartRequest = null
  enrollAbortController = null
  enrollLoading.value = false

  if (requestToken !== enrollRequestToken.value || !enrollModal.value.open) {
    return
  }

  if (!response.success) {
    enrollmentMayBeActive.value = false
    enrollLoading.value = false
    enrollActiveFinger.value = null
    enrollStatusText.value = 'Failed to start enrollment. You can select another finger and try again.'
    await Swal.fire({
      icon: 'error',
      title: 'Enrollment Failed',
      text: response?.data?.response?.data?.message || 'Unable to trigger enrollment on the device.',
      confirmButtonText: 'OK',
    })
    return;
  }

  const payload = response.data || {}

  enrollStatusText.value = 'Enrollment started. Waiting for template to be saved in local database...'
  enrollAbortController = new AbortController()

  const waitResult = await waitForTemplateSaved({
    userId: user.id,
    machineId,
    fingerId,
    token: pollToken,
    signal: enrollAbortController.signal,
    timeoutMs: 60000,
  })

  if (requestToken !== enrollRequestToken.value || !enrollModal.value.open) return
  enrollAbortController = null
  enrollLoading.value = false
  enrollmentMayBeActive.value = false

  if (waitResult.cancelled) {
    return
  }

  if (waitResult.found) {
    if (!enrollCompletedFingers.value.includes(fingerId)) {
      enrollCompletedFingers.value.push(fingerId)
    }
    enrollLastCompletedFinger.value = fingerId
    enrollActiveFinger.value = null
    enrollStatusText.value = `Enrollment finished for ${payload.finger_label || `Finger ${fingerId}`}. Template saved locally. You can enroll another finger now.`
    return
  }

  enrollActiveFinger.value = null
  enrollStatusText.value = waitResult.pullError
    ? `Enrollment did not complete: the template could not be pulled from the device (${waitResult.pullError}). Check that the scan finished on the device, then try this finger again.`
    : 'Enrollment did not complete: no template was detected. The scan may have failed or been cancelled on the device. You can try this finger again.'
}

const resetEnrollmentSelection = () => {
  enrollmentMayBeActive.value = false
  enrollmentClosing.value = false
  enrollLoading.value = false
  enrollActiveFinger.value = null
  enrollLastCompletedFinger.value = null
  enrollStatusText.value = ''
}

const cancelEnrollment = async () => {
  if (enrollmentClosing.value) return

  if (!enrollmentMayBeActive.value) {
    closeEnrollModal()
    return
  }

  enrollmentClosing.value = true
  enrollPollToken.value += 1
  enrollRequestToken.value += 1
  enrollAbortController?.abort()
  enrollAbortController = null
  enrollLoading.value = false
  enrollActiveFinger.value = null
  enrollStatusText.value = 'Cancelling enrollment on the machine...'

  if (enrollmentStartRequest) {
    await enrollmentStartRequest
    enrollmentStartRequest = null
  }

  const result = await machineStore.cancelEnrollment(
    { machine_id: enrollModal.value.machineId },
    { timeout: 15000 },
  )

  if (!result.success) {
    enrollmentClosing.value = false
    enrollStatusText.value = result?.data?.response?.data?.message || 'Unable to cancel enrollment on the machine.'
    return
  }

  resetEnrollmentSelection()
}

const closeEnrollModal = () => {
  enrollmentMayBeActive.value = false
  enrollPollToken.value += 1
  enrollRequestToken.value += 1
  enrollAbortController?.abort()
  enrollAbortController = null
  enrollmentStartRequest = null
  enrollLoading.value = false
  enrollActiveFinger.value = null
  enrollLastCompletedFinger.value = null
  enrollStatusText.value = ''
  enrollCompletedFingers.value = []
  enrollModal.value.open = false
}
</script>

<template>
  <div class="space-y-2">
    <section class="admin-page-header dark -ml-4 -mt-4 md:-ml-6 md:-mt-6 sticky px-2 py-1.5 top-0 z-20 -mr-4 border pb-2 shadow-sm md:-mr-6">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="min-w-0 shrink-0">
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h1 class="text-base font-semibold text-slate-900 dark:text-white">Users</h1>
            <div class="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-500 dark:text-slate-400">
            <span><strong class="font-semibold text-emerald-600 dark:text-emerald-400">{{ userStats.active }}</strong> active</span>
            <span><strong class="font-semibold text-slate-700 dark:text-slate-200">{{ userStats.withShift }}</strong> with shift</span>
            <!-- <span><strong class="font-semibold text-slate-700 dark:text-slate-200">{{ userStats.withAffiliation }}</strong> affiliated</span> -->
          </div>
            <!-- <span class="text-sm text-slate-500 dark:text-slate-400">{{ filteredUsers.length }} of {{ userStats.total }} shown</span> -->
          </div>

        </div>

        <div class="ml-auto flex min-w-0 max-w-[560px] flex-1 basis-[520px] flex-wrap items-center justify-end gap-2">
          <div class="flex min-w-0 flex-1 basis-[240px] items-stretch">
          <div class="relative min-w-0 flex-1">
          <button class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 pb-0.5">
            <svg class="fill-slate-500 dark:fill-slate-400" width="16" height="16" viewBox="0 0 20 20" fill="none">
              <path fill-rule="evenodd" clip-rule="evenodd"
                d="M3.04175 9.37363C3.04175 5.87693 5.87711 3.04199 9.37508 3.04199C12.8731 3.04199 15.7084 5.87693 15.7084 9.37363C15.7084 12.8703 12.8731 15.7053 9.37508 15.7053C5.87711 15.7053 3.04175 12.8703 3.04175 9.37363ZM9.37508 1.54199C5.04902 1.54199 1.54175 5.04817 1.54175 9.37363C1.54175 13.6991 5.04902 17.2053 9.37508 17.2053C11.2674 17.2053 13.003 16.5344 14.357 15.4176L17.177 18.238C17.4699 18.5309 17.9448 18.5309 18.2377 18.238C18.5306 17.9451 18.5306 17.4703 18.2377 17.1774L15.418 14.3573C16.5365 13.0033 17.2084 11.2669 17.2084 9.37363C17.2084 5.04817 13.7011 1.54199 9.37508 1.54199Z"
                fill="" />
            </svg>
          </button>
          <input id="search_button" type="text" v-model="search_user" placeholder="Search name, email, or contact"
            class="h-7 w-full rounded-none border border-r-0 border-white/15 bg-slate-950/30 py-1 pl-8 pr-2 text-xs font-medium text-white shadow-inner outline-none transition placeholder:text-slate-400 focus:border-cyan-300/60 focus:ring-2 focus:ring-cyan-300/30" />
          </div>
            <Button @click="addUser" :className="'h-7 !gap-1 !py-1 justify-center whitespace-nowrap !rounded-none !shrink-0 border border-cyan-300/30 bg-[linear-gradient(135deg,_#0891b2_0%,_#0f766e_100%)] !px-2 !text-[11px] font-semibold text-white shadow-sm hover:bg-[linear-gradient(135deg,_#0e7490_0%,_#115e59_100%)] focus:outline-none focus:ring-2 focus:ring-cyan-300/40'" size="sm" variant="primary"
              :startIcon="PlusIcon" class="[&_svg]:h-3 [&_svg]:w-3">User</Button>
          </div>
          <div class="grid grid-cols-2 gap-1.5 sm:flex sm:items-center">

            <button type="button" @click="openImportUserDatModal" class="inline-flex h-7 items-center justify-center gap-1 whitespace-nowrap rounded-none border border-cyan-300/30 bg-teal-800 px-2 text-[11px] font-semibold text-cyan-50 shadow-sm transition hover:border-cyan-200/60 hover:bg-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/40">
              <svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M20 14V4m-3 3 3-3 3 3" /></svg>
              Import Users
            </button>
            <button type="button" @click="openImportBiometricTemplateDatModal" class="inline-flex h-7 items-center justify-center gap-1 whitespace-nowrap rounded-none border border-cyan-300/30 bg-teal-800 px-2 text-[11px] font-semibold text-cyan-50 shadow-sm transition hover:border-cyan-200/60 hover:bg-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/40">
              <svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6m-8 10v-7m-3 3 3-3 3 3" /></svg>
              Import Templates
            </button>
          </div>
        </div>
      </div>
      <div class="absolute -bottom-5 right-4 z-30 md:right-6">
        <button
          type="button"
          class="inline-flex items-center gap-1 border border-cyan-300/30 bg-[linear-gradient(135deg,_#0891b2_0%,_#0f766e_100%)] px-1.5  text-[11px] font-semibold text-white shadow-sm transition hover:bg-[linear-gradient(135deg,_#0e7490_0%,_#115e59_100%)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/40 focus-visible:ring-offset-2"
          :aria-expanded="showFilters"
          aria-controls="user-filters"
          @click="showFilters = !showFilters"
        >
          <svg class="h-3 w-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M3 4h18l-7 8v7l-4 2v-9L3 4Z" />
          </svg>
          Filters
          <svg class="h-3 w-3 transition-transform" :class="{ 'rotate-180': showFilters }" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </div>

    </section>

    <UserTable
      :showFilters="showFilters"
      @viewUser="viewUser"
      @deleteUser="deleteUserPop"
      @editUser="editUser"
      @machineAction="openMachineAction"
      @updateOfficeShift="updateOfficeShift"
      @updateUserStatus="updateUserStatus"
      @updateUserAffiliation="updateUserAffiliation"
      :users="filteredUsers"
      :officeShifts="officeShifts"
      :departments="departments"
      :colleges="colleges"
      :web_layout="web_layout"
    />
    <ModalUser :authUser="authStore.user" :isEditUser="isEditUser" :user="user" :users="users" :officeShifts="officeShifts" :departments="departments" :colleges="colleges" :saveError="saveError" v-if="isUserAddModal" @save="saveUser"
      @close="isUserAddModal = false" :edit_type="1"/>
    <ModalDelete head="User" :data="user" :text="user.name" v-if="isDeleteModal" @save="saveUser" @close="isDeleteModal = false"
      @delete="deleteUser" />
    <FingerprintEnrollModal
      v-if="enrollModal.open"
      :user="enrollModal.user"
      :machine-id="enrollModal.machineId"
      :machine-name="enrollModal.machineName"
      :loading="enrollLoading"
      :enrollment-active="enrollmentMayBeActive"
      :status-text="enrollStatusText"
      :completed-finger-ids="enrollCompletedFingers"
      :active-finger-id="enrollActiveFinger"
      :last-completed-finger-id="enrollLastCompletedFinger"
      @close="closeEnrollModal"
      @cancel-enrollment="cancelEnrollment"
      @confirm="handleEnrollConfirm"
    />
    <ImportUserDatModal
      v-if="isImportUserDatModal"
      @close="isImportUserDatModal = false"
      @imported="handleUserDatImported"
    />
    <ImportBiometricTemplateDatModal
      v-if="isImportBiometricTemplateDatModal"
      @close="isImportBiometricTemplateDatModal = false"
      @imported="handleBiometricTemplateDatImported"
    />
  </div>
</template>

<style>
.machine-action-popup {
  border-radius: 0;
  border: 1px solid #cbd5e1;
  padding: 0;
  overflow: hidden;
}

.machine-action-heading {
  margin: 0;
  padding: 18px 20px 10px;
  background:
    radial-gradient(circle at top left, rgba(14, 165, 233, 0.18), transparent 30%),
    linear-gradient(135deg, #0f172a 0%, #1e293b 40%, #0f766e 100%);
  color: #fff;
  font-size: 18px;
  font-weight: 700;
}

.machine-action-dialog {
  padding: 14px 18px 0;
  text-align: left;
}

.machine-action-subtitle {
  margin: 0 0 12px;
  color: #475569;
  font-size: 13px;
}

.machine-action-list {
  display: grid;
  gap: 8px;
}

.machine-action-card {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
  min-height: 74px;
  border: 1px solid #cbd5e1;
  border-radius: 0;
  background: #fff;
  padding: 11px 12px;
  cursor: pointer;
  transition: border-color 160ms ease, background-color 160ms ease, box-shadow 160ms ease;
}

.machine-action-card:hover,
.machine-action-card.is-selected {
  border-color: #0891b2;
  background: #ecfeff;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
}

.machine-action-card input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.machine-action-mark {
  width: 14px;
  height: 14px;
  border: 2px solid #94a3b8;
  border-radius: 999px;
  background: #fff;
  box-shadow: inset 0 0 0 3px #fff;
}

.machine-action-card.is-selected .machine-action-mark {
  border-color: #0891b2;
  background: #0891b2;
}

.machine-action-checkmark {
  position: relative;
  width: 15px;
  height: 15px;
  border: 2px solid #94a3b8;
  background: #fff;
}

.machine-action-card.is-selected .machine-action-checkmark,
.machine-action-select-all.is-selected .machine-action-checkmark {
  border-color: #0891b2;
  background: #0891b2;
}

.machine-action-card.is-selected .machine-action-checkmark::after,
.machine-action-select-all.is-selected .machine-action-checkmark::after {
  content: '';
  position: absolute;
  left: 3px;
  top: 0;
  width: 5px;
  height: 9px;
  border: solid #fff;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}

.machine-action-copy {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.machine-action-title {
  color: #0f172a;
  font-size: 13px;
  font-weight: 700;
}

.machine-action-description {
  color: #64748b;
  font-size: 12px;
  line-height: 1.35;
}

.machine-action-badge {
  border: 1px solid #bae6fd;
  background: #f0f9ff;
  color: #0369a1;
  padding: 3px 7px;
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
}

.machine-action-select-all {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 10px;
  align-items: center;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  padding: 10px 12px;
  cursor: pointer;
}

.machine-action-select-all:hover,
.machine-action-select-all.is-selected {
  border-color: #0891b2;
  background: #ecfeff;
}

.machine-action-select-all input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.machine-action-select-all-copy {
  display: grid;
  gap: 1px;
  color: #0f172a;
  font-size: 13px;
  font-weight: 700;
}

.machine-action-select-all-copy small {
  color: #64748b;
  font-size: 11px;
  font-weight: 500;
}

.machine-action-scroll {
  max-height: 288px;
  overflow-y: auto;
  padding-right: 4px;
}

.machine-action-buttons {
  border-top: 1px solid #e2e8f0;
  margin: 16px 0 0;
  padding: 12px 18px 16px;
}

.machine-action-confirm,
.machine-action-cancel {
  border-radius: 0 !important;
  height: 34px;
  padding: 0 14px;
  font-size: 12px;
  font-weight: 700;
}

.machine-action-confirm {
  border: 1px solid rgba(103, 232, 249, 0.3) !important;
  background: linear-gradient(135deg, #0891b2 0%, #0f766e 100%) !important;
}

.machine-action-cancel {
  border: 1px solid #cbd5e1 !important;
  background: #fff !important;
  color: #334155 !important;
}
</style>

<style>
.nfc-enroll-grid{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:20px;text-align:left}.nfc-enroll-grid h3{font-size:14px;font-weight:600;margin-bottom:12px}.nfc-registered{border-left:1px solid #e2e8f0;padding-left:20px}.nfc-card-row{padding:12px 0;border-bottom:1px solid #e2e8f0;overflow-wrap:anywhere}.nfc-card-row strong{font-size:13px}.nfc-card-state{display:block;font-size:11px;color:#64748b;margin-top:4px}.nfc-row-actions{display:flex;gap:8px;margin-top:8px}.nfc-row-actions button,.nfc-new-card{border:1px solid #cbd5e1;padding:4px 8px;font-size:12px}.nfc-row-actions [data-delete]{color:#b91c1c}.nfc-new-card{margin:14px 0}.nfc-enable-switch{display:flex;align-items:center;gap:10px;font-size:13px;cursor:pointer}.nfc-enable-switch input{position:absolute;opacity:0;width:1px;height:1px}.nfc-switch-track{width:36px;height:20px;background:#94a3b8;border-radius:12px;position:relative}.nfc-switch-track:after{content:"";position:absolute;width:16px;height:16px;background:white;border-radius:50%;top:2px;left:2px;transition:transform .15s}.nfc-enable-switch input:checked+.nfc-switch-track{background:#0f766e}.nfc-enable-switch input:checked+.nfc-switch-track:after{transform:translateX(16px)}.nfc-enable-switch input:focus-visible+.nfc-switch-track{outline:2px solid #0891b2;outline-offset:3px}#nfc-card-notice{color:#0f766e;font-size:12px}@media(max-width:640px){.nfc-enroll-grid{grid-template-columns:1fr}.nfc-registered{border-left:0;border-top:1px solid #e2e8f0;padding:16px 0 0}}
</style>

<style>
.nfc-list-heading{display:flex!important;align-items:center;justify-content:space-between;gap:16px;text-align:left!important;padding:14px 20px!important}.nfc-header-enroll{margin:0!important;flex-shrink:0;font-size:12px!important;padding:7px 12px!important;border:1px solid #67e8f966!important;background:linear-gradient(135deg,#0891b2,#0f766e)!important;color:white!important}.nfc-card-state.is-enabled,.nfc-card-state.is-disabled{display:inline-flex;align-items:center;gap:5px;width:fit-content;margin-top:6px;padding:3px 8px;border:1px solid;font-size:11px;font-weight:600;border-radius:4px}.nfc-card-state.is-enabled{background:#ecfdf5;color:#047857;border-color:#a7f3d0}.nfc-card-state.is-disabled{background:#fef2f2;color:#b91c1c;border-color:#fecaca}.nfc-card-state.is-enabled:before,.nfc-card-state.is-disabled:before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}.nfc-card-row>div:first-child{display:flex;flex-direction:column;align-items:flex-start}@media(max-width:480px){.nfc-list-heading{gap:8px;padding:12px!important;font-size:17px!important}.nfc-header-enroll{font-size:11px!important}}
</style>
