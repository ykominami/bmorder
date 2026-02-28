document.addEventListener('DOMContentLoaded', () => {
  const sortBtn = document.getElementById('sortBtn');
  const statusDiv = document.getElementById('status');

  // 分類ルールの定義 (ここを自由にカスタマイズしてください)
  // キー: ターゲットフォルダ名
  // 値: マッチさせるキーワードの配列 (URLまたはタイトルに含まれているか)
  const categoryRules = {
    "Video": ["youtube", "vimeo", "netflix", "ニコニコ"],
    "Dev": ["github", "stackoverflow", "qiita", "zenn", "script"],
    "News": ["news", "ニュース", "yahoo", "cnn"],
    "Shopping": ["amazon", "rakuten", "メルカリ"]
  };

  sortBtn.addEventListener('click', async () => {
    const sourceFolderName = document.getElementById('sourceFolder').value;
    
    if (!sourceFolderName) {
      updateStatus("フォルダ名を入力してください。", "red");
      return;
    }

    updateStatus("処理中...", "blue");

    try {
      // 1. ソースフォルダ（整理元）を探す
      const sourceNodes = await chrome.bookmarks.search({ title: sourceFolderName });
      
      // フォルダが見つからない、またはフォルダではない場合
      const sourceFolder = sourceNodes.find(node => !node.url); 
      
      if (!sourceFolder) {
        updateStatus(`フォルダ「${sourceFolderName}」が見つかりませんでした。`, "red");
        return;
      }

      // 2. フォルダ内のブックマークを取得
      const children = await chrome.bookmarks.getChildren(sourceFolder.id);
      let moveCount = 0;

      for (const bookmark of children) {
        // フォルダ自体は移動させない（URLプロパティがあるものがブックマーク）
        if (!bookmark.url) continue;

        // 3. 分類先を判定
        const targetCategory = determineCategory(bookmark);

        if (targetCategory) {
          // 4. ターゲットフォルダを取得または作成して移動
          const targetFolderId = await getOrCreateFolderId(targetCategory, sourceFolder.parentId);
          await chrome.bookmarks.move(bookmark.id, { parentId: targetFolderId });
          moveCount++;
        }
      }

      updateStatus(`完了！ ${moveCount} 個のブックマークを移動しました。`, "green");

    } catch (error) {
      console.error(error);
      updateStatus("エラーが発生しました: " + error.message, "red");
    }
  });

  // ブックマークのタイトルやURLからカテゴリを判定する関数
  function determineCategory(bookmark) {
    const textToCheck = (bookmark.title + " " + bookmark.url).toLowerCase();

    for (const [category, keywords] of Object.entries(categoryRules)) {
      // いずれかのキーワードが含まれていれば、そのカテゴリを返す
      if (keywords.some(keyword => textToCheck.includes(keyword.toLowerCase()))) {
        return category;
      }
    }
    return null; // 該当なし
  }

  // 指定された名前のフォルダIDを取得する（なければ作成する）関数
  async function getOrCreateFolderId(title, parentId) {
    // 同じ親フォルダ内に、同じ名前のフォルダがあるか検索
    const children = await chrome.bookmarks.getChildren(parentId);
    const existingFolder = children.find(node => node.title === title && !node.url);

    if (existingFolder) {
      return existingFolder.id;
    } else {
      // なければ作成
      const newFolder = await chrome.bookmarks.create({
        parentId: parentId,
        title: title
      });
      return newFolder.id;
    }
  }

  function updateStatus(message, color) {
    statusDiv.textContent = message;
    statusDiv.style.color = color || "black";
  }
});