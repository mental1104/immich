<script lang="ts">
  import { savedSearchSidebarManager as tree } from '#lib/managers/saved-search-sidebar-manager.svelte.ts';
  import SavedSearchEditor from '#lib/modals/SavedSearchEditor.svelte';
  import SavedSearchFolderEditor from '#lib/modals/SavedSearchFolderEditor.svelte';
  import { queryClient } from '#lib/queries/client.ts';
  import { getSearchCatalogQuery } from '#lib/queries/search-preset.query.ts';
  import { Route } from '#lib/route.ts';
  import { Button, Icon, modalManager } from '@immich/ui';
  import {
    mdiBookmarkMultipleOutline,
    mdiChevronDown,
    mdiChevronRight,
    mdiFolderOutline,
    mdiFolderPlusOutline,
    mdiPencilOutline,
    mdiPlus,
  } from '@mdi/js';
  import { createQuery } from '@tanstack/svelte-query';
  import { t } from 'svelte-i18n';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';

  const isSavedSearch = $derived(page.url.pathname.startsWith(Route.savedSearches()));
  const catalog = createQuery(
    () => ({ ...getSearchCatalogQuery(), enabled: tree.expanded || isSavedSearch }),
    () => queryClient,
  );
  const folders = $derived(catalog.data?.folders ?? []);
  const presets = $derived(catalog.data?.presets ?? []);
  const selectedId = $derived(isSavedSearch ? (page.url.searchParams.get('ruleId') ?? presets[0]?.id ?? null) : null);

  $effect(() => {
    if (!isSavedSearch) return;
    tree.expanded = true;
    const folderId = presets.find(({ id }) => id === selectedId)?.folderId;
    if (folderId) tree.folders.add(folderId);
  });

  /** @param folderId 新建规则的默认一级文件夹，可省略。@returns 保存成功后直接打开其照片；取消不改变页面。 */
  async function create(folderId?: string) {
    const id = await modalManager.show(SavedSearchEditor, { folders, folderId });
    if (id) await goto(Route.savedSearches({ ruleId: id }));
  }
</script>

<button
  type="button"
  class="flex w-full items-center gap-4 rounded-e-full py-3 ps-5 pe-4 text-left hover:bg-subtle hover:text-primary"
  aria-expanded={tree.expanded}
  aria-controls="saved-search-rule-tree"
  onclick={() => (tree.expanded = !tree.expanded)}
>
  <!-- 与NavbarItem保持相同左边距、图标尺寸及文字样式。 -->
  <Icon icon={mdiBookmarkMultipleOutline} size="1.375em" class="shrink-0" /><span class="grow text-sm font-medium"
    >{$t('saved_searches')}</span
  ><Icon icon={tree.expanded ? mdiChevronDown : mdiChevronRight} size="18" />
</button>
{#if tree.expanded}
  <div id="saved-search-rule-tree" class="ps-7 pb-2 text-sm" aria-label={$t('saved_searches')}>
    {#if catalog.isPending}<p role="status" class="px-3 py-2 opacity-60">{$t('loading')}</p>
    {:else if catalog.isError}<Button size="small" variant="ghost" onclick={() => catalog.refetch()}
        >{$t('retry')}</Button
      >
    {:else}
      {#each presets.filter((preset) => !preset.folderId) as preset (preset.id)}
        <a
          class="block truncate rounded-e-full px-3 py-2 hover:bg-subtle"
          class:font-semibold={selectedId === preset.id}
          class:text-primary={selectedId === preset.id}
          aria-current={selectedId === preset.id ? 'page' : undefined}
          href={Route.savedSearches({ ruleId: preset.id })}>{preset.name}</a
        >
      {/each}
      {#each folders as folder (folder.id)}
        <div class="group">
          <div class="flex items-center">
            <button
              type="button"
              class="flex min-w-0 grow items-center gap-2 rounded-e-full px-3 py-2 text-left hover:bg-subtle"
              aria-expanded={tree.folders.has(folder.id)}
              onclick={() => {
                if (tree.folders.has(folder.id)) tree.folders.delete(folder.id);
                else tree.folders.add(folder.id);
              }}
            >
              <Icon icon={tree.folders.has(folder.id) ? mdiChevronDown : mdiChevronRight} size="14" /><Icon
                icon={mdiFolderOutline}
                size="16"
              /><span class="truncate">{folder.name}</span>
            </button>
            <button
              type="button"
              class="shrink-0 rounded-sm p-1 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 max-md:opacity-100"
              aria-label={`${$t('saved_searches_rename_folder')}: ${folder.name}`}
              onclick={() => modalManager.show(SavedSearchFolderEditor, { folder })}
              ><Icon icon={mdiPencilOutline} size="14" /></button
            >
          </div>
          {#if tree.folders.has(folder.id)}
            <div class="ps-6">
              {#each presets.filter((preset) => preset.folderId === folder.id) as preset (preset.id)}
                <a
                  class="block truncate rounded-e-full px-3 py-2 hover:bg-subtle"
                  class:font-semibold={selectedId === preset.id}
                  class:text-primary={selectedId === preset.id}
                  aria-current={selectedId === preset.id ? 'page' : undefined}
                  href={Route.savedSearches({ ruleId: preset.id })}>{preset.name}</a
                >
              {/each}
            </div>
          {/if}
        </div>
      {/each}
      <div class="mt-1 flex gap-1 px-1">
        <Button size="small" variant="ghost" leadingIcon={mdiPlus} onclick={() => create()}
          >{$t('saved_searches_new')}</Button
        >
        <Button
          size="small"
          variant="ghost"
          aria-label={$t('saved_searches_new_folder')}
          onclick={() => modalManager.show(SavedSearchFolderEditor, {})}
          ><Icon icon={mdiFolderPlusOutline} size="18" /></Button
        >
      </div>
    {/if}
  </div>
{/if}
