export function configureSerialization(schema, { omitFields = [] } = {}) {
  const transform = (_document, value) => {
    if (value._id != null) value.id = value._id.toString();
    delete value._id;
    delete value.__v;

    for (const field of omitFields) delete value[field];

    return value;
  };

  schema.set('toJSON', { transform });
  schema.set('toObject', { transform });
}
