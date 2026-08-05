class EditableLabel {
  /**
   * @param {HTMLElement|string} target Container element or CSS selector.
   * @param {Object} options
   * @param {string} options.value Initial text value.
   * @param {boolean} [options.allowEmpty=false] Allow empty values.
   * @param {number} [options.minCharacters=1] Minimum number of characters.
   * @param {number} [options.maxCharacters=60] Maximum number of characters.
   * @param {boolean} [options.trimValue=true] Remove whitespace when validating.
   * @param {(value: string) => boolean|string} [options.validate]
   *        Returns true if valid or an error message.
   * @param {(newValue: string, oldValue: string) => void|Promise<void>} [options.onSuccess]
   * @param {(error: unknown) => void} [options.onError]
   */
  constructor(target, options = {}) {
    this.container =
      typeof target === "string"
        ? document.querySelector(target)
        : target;

    if (!this.container) {
      throw new Error("EditableLabel container element not found.");
    }

    this.value = String(options.value ?? "");
    this.allowEmpty = options.allowEmpty ?? false;
    this.minCharacters = options.minCharacters ?? 1;
    this.maxCharacters = options.maxCharacters ?? 60;
    this.trimValue = options.trimValue ?? true;
    this.validate = options.validate ?? (() => this.constructor.defaultValidate(this.value, {
      allowEmpty: this.allowEmpty,
      minCharacters: this.minCharacters,
      maxCharacters: this.maxCharacters,
      trimValue: this.trimValue
    }));
    this.onSuccess = options.onSuccess ?? (() => {});
    this.onError = options.onError ?? console.error;

    this.isEditing = false;

    this.label = document.createElement("span");
    this.label.className = "editable-label";
    this.label.tabIndex = 0;
    this.label.title = "Double-click to edit";

    this.input = document.createElement("input");
    this.input.className = "editable-label__input";
    this.input.type = "text";
    this.input.style.display = "none";

    this.error = document.createElement("div");
    this.error.className = "editable-label__error";
    this.error.setAttribute("aria-live", "polite");

    this.container.append(this.label, this.input, this.error);

    this.bindEvents();
    this.render();
  }

  static defaultValidate(value, config = {}) {
    const {
      allowEmpty = false,
      minCharacters = 1,
      maxCharacters = 60,
      trimValue = true
    } = config;

    const processedValue = trimValue ? value.trim() : value;

    if (!processedValue && !allowEmpty) {
      return "Name cannot be empty.";
    }

    if (processedValue.length < minCharacters) {
      const unit = minCharacters === 1 ? 'character' : 'characters';
      return `Name must have at least ${minCharacters} ${unit}.`;
    }

    if (processedValue.length > maxCharacters) {
      return `Name cannot exceed ${maxCharacters} characters.`;
    }

    return true;
  }

  bindEvents() {
    this.label.addEventListener("dblclick", () => {
      this.startEditing();
    });

    this.label.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === "F2") {
        event.preventDefault();
        this.startEditing();
      }
    });

    this.input.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        event.preventDefault();
        this.confirm();
      }

      if (event.key === "Escape") {
        event.preventDefault();
        this.cancel();
      }
    });

    this.input.addEventListener("blur", () => {
      this.cancel();
    });

    this.input.addEventListener("input", () => {
      this.clearError();
    });
  }

  startEditing() {
    if (this.isEditing) return;

    this.isEditing = true;
    this.input.value = this.value;
    this.label.style.display = "none";
    this.input.style.display = "inline-block";
    this.clearError();

    this.input.focus();
    this.input.select();
  }

  async confirm() {
    if (!this.isEditing) return;

    const oldValue = this.value;
    const newValue = this.trimValue ? this.input.value.trim() : this.input.value;
    const validationResult = this.validate(newValue);

    if (validationResult !== true) {
      this.showError(
        typeof validationResult === "string"
          ? validationResult
          : "Invalid value."
      );

      this.input.focus();
      return;
    }

    if (newValue === oldValue) {
      this.finishEditing();
      return;
    }

    try {
      this.input.disabled = true;

      await this.onSuccess(newValue, oldValue);

      this.value = newValue;
      this.render();
      this.finishEditing();
    } catch (error) {
      this.input.disabled = false;
      this.showError(
        error instanceof Error
          ? error.message
          : "Failed to update value."
      );

      this.onError(error);
      this.input.focus();
    }
  }

  cancel() {
    if (!this.isEditing || this.input.disabled) return;

    this.input.value = this.value;
    this.finishEditing();
  }

  finishEditing() {
    this.isEditing = false;
    this.input.disabled = false;
    this.input.style.display = "none";
    this.label.style.display = "inline-block";
    this.clearError();
    this.label.focus();
  }

  render() {
    this.label.textContent = this.value;
  }

  showError(message) {
    this.error.textContent = message;
    this.input.setAttribute("aria-invalid", "true");
  }

  clearError() {
    this.error.textContent = "";
    this.input.removeAttribute("aria-invalid");
  }

  setValue(value) {
    this.value = String(value ?? "");
    this.render();
  }

  getValue() {
    return this.value;
  }

  destroy() {
    this.container.replaceChildren();
  }
}

if (typeof window !== 'undefined') {
  window.EditableLabel = EditableLabel;
}
