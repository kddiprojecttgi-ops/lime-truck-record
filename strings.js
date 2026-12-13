/**
 * Centralized UI Text Strings
 * Edit values in this file to customize any label, heading, button, or message.
 */
export const STRINGS = {
  app: {
    documentTitle: 'ထုံးပို့စာရင်း',
    brandTitle: 'ထုံးပို့စာရင်း',
  },

  nav: {
    addRecord: 'မှတ်တမ်းအသစ်',
    records: 'မှတ်တမ်းဇယား',
    dropdowns: 'ရွေးချယ်စရာများ',
    reloadPage: 'Reload',
  },

  summary: {
    recordsUnit: 'ခု',
    tonnageUnit: 'ဖန်',
  },

  sync: {
    connectingTitle: 'အင်တာနက်ချိတ်ဆက်နေသည် (ချိတ်မရလျှင် VPN သုံးပါ)',
    connectedTitle: 'အင်တာနက်ချိတ်ဆက်ပြီးပြီ',
    localFallbackTitle: 'Local Storage Mode',
    localFallbackText:
      'Supabase table များ မတွေ့သေးပါ (သို့) ချိတ်ဆက်မှု မရရှိသေးပါ။ လက်ရှိတွင် Browser Local Storage ဖြင့် ယာယီသိမ်းဆည်းနေပါသည်။',
    retryButton: 'Supabase ပြန်ချိတ်မည်',
    dismissButton: 'ပိတ်မည်',
  },

  addForm: {
    heading: 'မှတ်တမ်းအသစ် ထည့်သွင်းရန်',
    subtitle: 'လိုအပ်သော အချက်အလက်များကို ဖြည့်စွက်ပြီး သိမ်းဆည်းမည် ကို နှိပ်ပါ။',
    fields: {
      date: 'ရက်စွဲ',
      kiln: 'ဖိုနံပါတ်',
      truck: 'ကားနံပါတ်',
      tonnage: 'ဖန်',
      site: 'ပို့မယ့်ဆိုဒ်',
      note: 'မှတ်ချက် (Optional)',
    },
    placeholders: {
      selectOption: '-- ရွေးချယ်ပါ --',
      note: 'မှတ်ချက် ရေးရန် (မထည့်လည်း ရပါသည်)',
    },
    setNowButton: 'ယခုအချိန်',
    submitButton: 'သိမ်းဆည်းမည်',
    submittingButton: 'သိမ်းဆည်းနေသည်...',
  },

  recordsSection: {
    heading: 'ပို့ဆောင်မှု မှတ်တမ်းဇယား',
    showingTemplate: 'မှတ်တမ်း {filtered} ခု (စုစုပေါင်း {total} ခု)',
    toggleFiltersShow: 'Filter ဖွင့်မည်',
    toggleFiltersHide: 'Filter ပိတ်မည်',
    clearFiltersButton: 'Filter ရှင်းမည်',
    printButton: 'Print as PDF',
  },

  filters: {
    allOption: 'အားလုံး',
    toggleLabel: 'Filter',
    kilnLabel: 'ဖိုနံပါတ်',
    truckLabel: 'ကားနံပါတ်',
    tonnageLabel: 'ဖန်',
    siteLabel: 'ပို့မယ့်ဆိုဒ်',
    noteLabel: 'မှတ်ချက် ရှာရန်',
    notePlaceholder: 'မှတ်ချက်ဖြင့် ရှာဖွေပါ...',
    clearColumnButton: 'ရှင်းမည်',
    selectedCountTemplate: '{count} ခု',
    emptyOptions: 'ရွေးချယ်စရာ မရှိသေးပါ',
    activeSummaryPrefix: 'ပေါင်းစစ်နေသည် - ',
    filteredTonnageTemplate: ' · စုစုပေါင်း {tonnage} ဖန်',
  },

  table: {
    headers: {
      no: 'No',
      date: 'နေ့စွဲနဲ့အချိန်',
      kiln: 'ဖိုနံပါတ်',
      truck: 'ကားနံပါတ်',
      tonnage: 'ဖန်',
      site: 'ပို့မယ့်ဆိုဒ်',
      note: 'မှတ်ချက်',
      actions: 'လုပ်ဆောင်ချက်',
    },
    sortButtonTitle: '{column} အလိုက် စီမည်',
    editButton: 'Edit',
    deleteButton: 'Delete',
    emptyNoteFallback: '—',
    emptyTitle: 'မှတ်တမ်း မရှိသေးပါ',
    emptyDescription: 'အထက်ပါ ဖောင်မှတစ်ဆင့် ပထမဆုံး ပို့ဆောင်မှု မှတ်တမ်းကို ထည့်သွင်းပါ။',
    emptyActionAdd: 'မှတ်တမ်းအသစ် ထည့်မည်',
    emptyFilteredTitle: 'ရှာဖွေမှုနှင့် ကိုက်ညီသော မှတ်တမ်း မတွေ့ပါ',
    emptyFilteredDescription: 'ရွေးချယ်ထားသော Filter များကို ပြန်လည်ရှင်းလင်းပြီး ထပ်မံစစ်ဆေးပါ။',
    emptyActionClear: 'Filter အားလုံး ရှင်းမည်',
  },

  pagination: {
    previous: 'Prev',
    next: 'Next',
    rangeTemplate: '{start}–{end} / {total} ခု (စာမျက်နှာ {page}/{totalPages})',
  },

  dropdownManager: {
    heading: 'Dropdown စာရင်းများ စီမံရန်',
    subtitle: 'အထက်ပါ ဖောင်နှင့် Filter များတွင် အသုံးပြုမည့် ရွေးချယ်စရာများကို ထည့်သွင်းခြင်း၊ ပြင်ဆင်ခြင်း သို့မဟုတ် ဖျက်ခြင်း ပြုလုပ်နိုင်ပါသည်။',
    expandButton: 'ဖွင့်မည်',
    collapseButton: 'ပိတ်မည်',
    addButton: 'ထည့်မည်',
    editButtonTitle: 'ပြင်ဆင်မည်',
    saveEditButton: 'သိမ်းမည်',
    savingEditButton: 'သိမ်းနေသည်...',
    cancelEditButton: 'မလုပ်တော့ပါ',
    deleteButtonTitle: 'ဖျက်မည်',
    emptyList: 'စာရင်း မရှိသေးပါ',
    itemCountSuffix: 'ခု',
    categories: {
      kiln_no: {
        label: 'ဖိုနံပါတ်',
        placeholder: 'ဥပမာ - ဖို (၁)',
      },
      truck_no: {
        label: 'ကားနံပါတ်',
        placeholder: 'ဥပမာ - 7K-4521',
      },
      tonnage: {
        label: 'ဖန်',
        placeholder: 'ဥပမာ - 10',
      },
      destination_site: {
        label: 'ပို့မယ့်ဆိုဒ်',
        placeholder: 'ဥပမာ - Site A',
      },
    },
  },

  editModal: {
    title: 'မှတ်တမ်း ပြင်ဆင်ရန်',
    saveButton: 'ပြင်ဆင်သိမ်းဆည်းမည်',
    savingButton: 'သိမ်းဆည်းနေသည်...',
    cancelButton: 'မလုပ်တော့ပါ',
  },

  confirmModal: {
    deleteRecordTitle: 'မှတ်တမ်း ဖျက်ရန် အတည်ပြုပါ',
    deleteRecordMessage: 'ဤပို့ဆောင်မှု မှတ်တမ်း ({info}) ကို ဖျက်ရန် သေချာပါသလား။ ဖျက်ပြီးပါက ပြန်ယူ၍ မရနိုင်ပါ။',
    deleteOptionTitle: 'ရွေးချယ်စရာ ဖျက်ရန် အတည်ပြုပါ',
    deleteOptionMessage: '"{category}" စာရင်းမှ "{value}" ကို ဖျက်ရန် သေချာပါသလား။',
    confirmDeleteButton: 'ဖျက်မည်',
    cancelButton: 'မလုပ်တော့ပါ',
  },

  messages: {
    validationRequired: 'ကျေးဇူးပြု၍ ရက်စွဲနှင့် Dropdown အားလုံးကို ပြည့်စုံစွာ ဖြည့်စွက်ပါ။',
    validationMissingOptions: 'Dropdown စာရင်းအားလုံးတွင် အနည်းဆုံး ရွေးချယ်စရာ (၁) ခုစီ ရှိရန် လိုအပ်ပါသည်။',
    recordAdded: 'မှတ်တမ်းအသစ် ထည့်သွင်းပြီးပါပြီ။',
    recordUpdated: 'မှတ်တမ်းကို ပြင်ဆင်သိမ်းဆည်းပြီးပါပြီ။',
    recordDeleted: 'မှတ်တမ်းကို ဖျက်လိုက်ပါပြီ။',
    optionAdded: '"{value}" ကို {category} စာရင်းသို့ ထည့်သွင်းပြီးပါပြီ။',
    optionUpdated: '"{value}" ကို {category} စာရင်းတွင် ပြင်ဆင်သိမ်းဆည်းပြီးပါပြီ။',
    optionDeleted: '"{value}" ကို {category} စာရင်းမှ ဖျက်လိုက်ပါပြီ။',
    optionDuplicate: '"{value}" သည် {category} စာရင်းတွင် ရှိပြီးသားဖြစ်ပါသည်။',
    optionEmpty: 'ထည့်သွင်းလိုသော စာသားကို ရိုက်ထည့်ပါ။',
    supabaseConnected: 'Supabase နှင့် အောင်မြင်စွာ ချိတ်ဆက်ပြီးပါပြီ။',
    supabaseErrorPrefix: 'လုပ်ဆောင်ချက် မအောင်မြင်ပါ - ',
  },

  print: {
    title: 'ထုံးပို့စာရင်း',
    generatedAtLabel: 'Print ထုတ်သည့်အချိန်:',
    activeFiltersLabel: 'Filter:',
    allRecordsFilterLabel: 'မှတ်တမ်းအားလုံး',
    totalRowsLabel: 'စုစုပေါင်း အရေအတွက်:',
    totalTonnageLabel: 'စုစုပေါင်း ဖန်:',
  },

  months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],

  defaultOptions: {
    kiln_no: ['ဖို-၁', 'ဖို-၂', 'ဖို-၃'],
    truck_no: ['6M-1024', '8P-4419', '3K-7782'],
    tonnage: ['5', '10', '15', '20'],
    destination_site: ['Site A (ရန်ကုန်)', 'Site B (မန္တလေး)', 'Site C (နေပြည်တော်)'],
  },
};
