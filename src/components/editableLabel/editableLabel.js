const nameLabel = new EditableLabel("#editable-name", {
  value: "Nombre inicial",

  validate(name) {
    if (!name.trim()) {
      return "Debes escribir un nombre.";
    }

    if (!/^[a-záéíóúüñ0-9 _-]+$/i.test(name)) {
      return "El nombre contiene caracteres no permitidos.";
    }

    return true;
  },

  async onSuccess(newName, oldName) {
    const response = await fetch("/api/items/123", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name: newName
      })
    });

    if (!response.ok) {
      throw new Error("El servidor no ha aceptado el nuevo nombre.");
    }

    console.log(`Nombre cambiado: ${oldName} → ${newName}`);
  },

  onError(error) {
    console.error("Error actualizando el nombre:", error);
  }
});