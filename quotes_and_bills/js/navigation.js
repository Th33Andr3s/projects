// The actions that one view asks of another (switch section, open a document,
// redraw everything). main.js connects them at startup; this way the views do
// not import each other.
export const hooks = {
  go_to_view: () => {},
  open_document: () => {},
  refresh_all: () => {},
  refresh_reminder: () => {},
  refresh_clients: () => {},
  refresh_products: () => {},
  refresh_documents: () => {},
};
