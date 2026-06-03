import {
  api,
  checkedValues,
  config,
  confirm as confirmDialog,
  init as initCommon,
  T,
  Ts,
  toast,
} from './common.js';

function listsPage(cfg) {
  const emptyForm = () => ({
    id: null,
    uuid: '',
    name: '',
    type: 'private',
    optin: 'single',
    status: 'active',
    tags: [],
    description: '',
  });

  return {
    query: cfg.query,
    total: cfg.total,
    allSelected: false,
    selected: [],
    form: emptyForm(),
    tagsText: '',
    isEditing: false,
    i18nReady: false,

    async init() {
      await initCommon();
      this.i18nReady = true;
    },

    get isArchived() {
      return this.form.status === 'archived';
    },

    set isArchived(value) {
      this.form.status = value ? 'archived' : 'active';
    },

    resetForm() {
      this.form = emptyForm();
      this.tagsText = '';
      this.isEditing = false;
    },

    openNew() {
      this.resetForm();
      this.$refs.dialog.showModal();
      this.$nextTick(() => this.$refs.name.focus());
    },

    openEdit(list) {
      this.form = {
        ...emptyForm(),
        ...list,
        tags: Array.isArray(list.tags) ? list.tags : [],
      };
      this.tagsText = this.form.tags.join(', ');
      this.isEditing = true;
      this.$refs.dialog.showModal();
      this.$nextTick(() => this.$refs.name.focus());
    },

    close() {
      this.$refs.dialog.close();
    },

    payload() {
      return {
        name: this.form.name,
        type: this.form.type,
        optin: this.form.optin,
        status: this.form.status,
        tags: this.tagsText.split(',').map((tag) => tag.trim()).filter(Boolean),
        description: this.form.description || '',
      };
    },

    async save() {
      const uri = this.isEditing ? `/lists/${this.form.id}` : '/lists';
      const method = this.isEditing ? 'PUT' : 'POST';
      const data = await api('lists.save', uri, method, this.payload());
      toast(Ts(this.isEditing ? 'globals.messages.updated' : 'globals.messages.created', { name: data.name }));
      window.location.reload();
    },

    onCheck() {
      this.allSelected = false;
      this.selected = checkedValues('input[name="id"]');
    },

    toggleVisible(event) {
      document.querySelectorAll('input[name="id"]').forEach((el) => {
        el.checked = event.target.checked;
      });
      this.onCheck();
    },

    selectAllQuery() {
      this.allSelected = true;
      this.selected = [];
    },

    numSelected() {
      return this.allSelected ? this.total : this.selected.length;
    },

    numSelectedLabel() {
      return Ts('globals.messages.numSelected', { num: this.numSelected() });
    },

    selectAllLabel() {
      return Ts('globals.messages.selectAll', { num: this.total });
    },

    async deleteList(list) {
      if (!(await confirmDialog(T('lists.confirmDelete')))) {
        return;
      }
      await api('lists.delete', `/lists/${list.id}`, 'DELETE');
      toast(Ts('globals.messages.deleted', { name: list.name }));
      window.location.reload();
    },

    async deleteSelected() {
      const count = this.numSelected();
      if (count === 0 || !(await confirmDialog(Ts('globals.messages.confirmDelete', {
        num: count,
        name: T('globals.terms.list').toLowerCase(),
      })))) {
        return;
      }

      const params = new URLSearchParams();
      if (this.allSelected) {
        params.set('query', this.query || '');
        params.set('all', 'true');
      } else {
        this.selected.forEach((id) => params.append('id', id));
      }

      await api('lists.delete', `/lists?${params.toString()}`, 'DELETE');
      toast(Ts('globals.messages.deletedCount', {
        num: count,
        name: T('globals.terms.list'),
      }));
      window.location.reload();
    },

    async createOptinCampaign(list) {
      if (!(await confirmDialog())) {
        return;
      }

      const data = await api('campaigns.create', '/campaigns', 'POST', {
        name: Ts('lists.optinTo', { name: list.name }),
        subject: Ts('lists.confirmSub', { name: list.name }),
        lists: [list.id],
        from_email: config.from_email,
        content_type: 'richtext',
        messenger: 'email',
        type: 'optin',
      });
      window.location.href = `/admin/campaigns/${data.id}#content`;
    },
  };
}

window.listsPage = listsPage;
