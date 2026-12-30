// Use the native grid schema's spacing token instead of overriding selector
// internals. An unnamed grid keeps value-changed data flat.
const editorLayout = {
  schema: fields => fields.length>1 ? [{type:'grid',name:'',flatten:true,schema:fields}] : fields,
  css: `
    ha-form{display:block;--form-grid-column-count:1;--ha-space-6:10px}
    ha-form + ha-form{margin-block-start:10px}
    details{margin-block-start:16px;padding:12px}
    details[open] summary{margin-block-end:10px}
  `
};
