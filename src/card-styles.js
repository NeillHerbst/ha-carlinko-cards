// Shared dashboard styles. Public overrides are inherited from the card host.
const cardStyles = `
  :host{display:block;min-width:0;container-type:inline-size}
  ha-card{
    --cl-radius:var(--carlinko-card-radius,var(--ha-card-border-radius,20px));
    --cl-padding:var(--carlinko-card-padding,16px);
    --cl-surface:var(--carlinko-card-background,var(--ha-card-background,var(--card-background-color,#1c1c1c)));
    --cl-text:var(--carlinko-primary-text-color,var(--primary-text-color,#eee));
    --cl-secondary:var(--carlinko-secondary-text-color,var(--secondary-text-color,#aaa));
    --cl-tile:var(--carlinko-tile-background,var(--secondary-background-color,#80808020));
    --cl-tile-radius:var(--carlinko-tile-radius,12px);
    --cl-gap:var(--carlinko-tile-gap,8px);
    --cl-section-size:var(--carlinko-section-title-font-size,14px);
    --cl-success:var(--carlinko-success-color,var(--success-color,#22b455));
    --cl-warning:var(--carlinko-warning-color,var(--warning-color,#ffab40));
    --cl-critical:var(--carlinko-critical-color,var(--error-color,#eb5757));
    --cl-info:var(--carlinko-info-color,var(--info-color,#3d94f2));
    --cl-neutral:var(--carlinko-neutral-color,var(--disabled-text-color,#aab6c4));
    --cl-soc:var(--carlinko-soc-color,#c9b98f);
    --cl-focus:var(--carlinko-focus-color,var(--primary-color,#4eb3ff));
    display:block;box-sizing:border-box;min-width:0;
    background:var(--cl-surface);border-radius:var(--cl-radius);color:var(--cl-text);
  }
  :is(.title,.card-title){
    margin:0;min-width:0;text-align:start;font-weight:700;line-height:1.25;
    font-size:var(--carlinko-title-font-size,clamp(16px,4.8cqw,22px));overflow-wrap:anywhere;
  }
  :is(.section-title,.chart-title,.tile-heading){
    font-size:var(--cl-section-size);font-weight:650;overflow-wrap:anywhere;
  }
  :focus-visible{outline:2px solid var(--cl-focus);outline-offset:2px}
  .metric-tile{
    display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:1fr auto 1fr;
    align-items:center;justify-items:center;text-align:center;gap:3px;
    box-sizing:border-box;min-width:0;padding:8px 3px;
    background:var(--cl-tile);border-radius:var(--cl-tile-radius);
  }
  :is(.metric-label,.metric-value,.metric-unit){max-width:100%;overflow-wrap:anywhere}
  .metric-label{color:var(--cl-secondary);font-size:var(--carlinko-label-font-size,clamp(9px,3cqw,12px));line-height:1.15}
  .metric-value{font-size:var(--carlinko-value-font-size,clamp(13px,5cqw,23px));font-weight:700;line-height:1.2;font-variant-numeric:tabular-nums}
  .metric-unit{color:var(--cl-secondary);font-size:var(--carlinko-unit-font-size,clamp(8px,2.8cqw,11px));line-height:1.2}
  button.history-refresh{
    box-sizing:border-box;display:grid;place-items:center;flex:none;width:36px;height:36px;padding:0;
    font:inherit;color:inherit;background:var(--cl-tile);border:1px solid var(--divider-color,#80808055);
    border-radius:var(--cl-tile-radius);cursor:pointer;
  }
  button.history-refresh ha-icon{--mdc-icon-size:18px}
  button.history-refresh:is(:disabled,[aria-disabled="true"]){opacity:.4;cursor:default}
`;
