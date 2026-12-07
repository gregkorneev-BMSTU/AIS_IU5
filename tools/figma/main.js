if (!['build','select'].includes(AUTO)) figma.showUI(__html__, {width: 520, height: 410, title: 'АИС ИУ5'});
const show = status => { if (!['build','select'].includes(AUTO)) figma.ui.postMessage({status}); };

const uploads = new Map();
function upload(file, bytes) {
  return new Promise((resolve, reject) => {
    uploads.set(file, {resolve, reject});
    figma.ui.postMessage({file, bytes});
  });
}
function utf8(value) {
  return Uint8Array.from(encodeURIComponent(value).replace(/%([a-f\d]{2})/gi, (_, code) => String.fromCharCode(parseInt(code, 16))), c => c.charCodeAt(0));
}
async function audit() {
  await figma.loadAllPagesAsync();
  const pages = figma.root.children.map(page => {
    const nodes = page.findAll();
    return {
      page: page.name, count: nodes.length,
      components: nodes.filter(n => n.type === 'COMPONENT' || n.type === 'COMPONENT_SET').slice(0, 100).map(n => [n.id, n.name, n.width, n.height]),
      reactions: nodes.filter(n => n.reactions && n.reactions.length).length,
      flow: page.flowStartingPoints,
      roots: page.children.map(n => [n.name, n.type]),
    };
  });
  const styles = (await figma.getLocalTextStylesAsync()).map(s => [s.name, s.fontName, s.fontSize]);
  const text = JSON.stringify({pages, styles}, null, 2);
  show(text);
  try { await upload('source-inventory.json', utf8(text)); } catch (_) { show(text); }
}
let busy = false;
figma.ui.onmessage = async message => {
  if (message.ready && ['export','polish'].includes(AUTO)) message.command = AUTO;
  if (message.ack) {
    const call = uploads.get(message.ack);
    uploads.delete(message.ack);
    if (call) message.error ? call.reject(Error(message.error)) : call.resolve();
    return;
  }
  if (message.command) await run(message.command);
};
async function run(command) {
  if (busy) return;
  busy = true;
  try {
    if (command === 'audit') await audit();
    if (command === 'select') await selectStart();
    if (command === 'build') {
      await buildPrototype();
      if (AUTO === 'build') figma.closePlugin('Прототип собран.');
    }
    if (command === 'export') await exportPrototype();
    if (command === 'polish') await polishAndExport();
  } catch (error) {
    show(`${String(error)}\n${error.stack || ''}`);
    if (AUTO === 'build') figma.closePlugin(String(error));
    else figma.notify(String(error), {error:true,timeout:14000});
  } finally { busy = false; }
}
