package com.mishha.scan.data

import android.content.Context
import androidx.room.*
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "docs", indices = [Index("folderId")])
data class Doc(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val title: String,
    val folderId: Long? = null,
    /** "scan": pages are images; "pdf": an imported PDF file */
    val kind: String = "scan",
    val createdAt: Long = System.currentTimeMillis(),
    val updatedAt: Long = System.currentTimeMillis(),
    val pageCount: Int = 0,
    val pdfPath: String? = null,
    val thumbPath: String? = null,
    /** 0 = waiting, 1 = done, 2 = failed, 3 = off */
    val ocrState: Int = 0,
    val favorite: Boolean = false,
    val named: Boolean = false,
    val sizeBytes: Long = 0
)

@Entity(
    tableName = "pages",
    foreignKeys = [ForeignKey(entity = Doc::class, parentColumns = ["id"], childColumns = ["docId"], onDelete = ForeignKey.CASCADE)],
    indices = [Index("docId")]
)
data class Page(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val docId: Long,
    val position: Int,
    /** processed page image (what is shown and exported) */
    val imagePath: String,
    /** the photo as taken, so the crop and filter can be changed later */
    val originalPath: String? = null,
    val filter: String = "enhanced",
    val rotation: Int = 0,
    /** detected/edited corners: x1,y1,x2,y2,x3,y3,x4,y4 normalised 0..1 */
    val corners: String? = null,
    val text: String = ""
)

@Entity(tableName = "folders")
data class Folder(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val createdAt: Long = System.currentTimeMillis()
)

@Entity(tableName = "tags", indices = [Index(value = ["name"], unique = true)])
data class Tag(@PrimaryKey(autoGenerate = true) val id: Long = 0, val name: String)

@Entity(
    tableName = "doc_tags", primaryKeys = ["docId", "tagId"],
    foreignKeys = [
        ForeignKey(entity = Doc::class, parentColumns = ["id"], childColumns = ["docId"], onDelete = ForeignKey.CASCADE),
        ForeignKey(entity = Tag::class, parentColumns = ["id"], childColumns = ["tagId"], onDelete = ForeignKey.CASCADE)
    ],
    indices = [Index("tagId")]
)
data class DocTag(val docId: Long, val tagId: Long)

/** Full-text index of every document: title + OCR/extracted text, folded for Arabic search. */
@Fts4
@Entity(tableName = "doc_fts")
data class DocFts(
    @PrimaryKey @ColumnInfo(name = "rowid") val rowid: Long,
    val title: String,
    val body: String
)

@Entity(tableName = "codes")
data class CodeItem(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val text: String,
    val format: String,
    val time: Long = System.currentTimeMillis()
)

data class DocWithTags(
    @Embedded val doc: Doc,
    @Relation(parentColumn = "id", entityColumn = "id", associateBy = Junction(DocTag::class, parentColumn = "docId", entityColumn = "tagId"))
    val tags: List<Tag>
)

@Dao
interface DocDao {
    @Transaction
    @Query("SELECT * FROM docs ORDER BY updatedAt DESC")
    fun all(): Flow<List<DocWithTags>>

    @Query("SELECT * FROM docs WHERE id = :id")
    fun observe(id: Long): Flow<Doc?>

    @Query("SELECT * FROM docs WHERE id = :id")
    suspend fun get(id: Long): Doc?

    @Query("SELECT * FROM docs WHERE ocrState = 0")
    suspend fun pendingOcr(): List<Doc>

    @Insert suspend fun insert(doc: Doc): Long
    @Update suspend fun update(doc: Doc)
    @Delete suspend fun delete(doc: Doc)

    @Query("SELECT * FROM pages WHERE docId = :docId ORDER BY position")
    fun pagesFlow(docId: Long): Flow<List<Page>>

    @Query("SELECT * FROM pages WHERE docId = :docId ORDER BY position")
    suspend fun pages(docId: Long): List<Page>

    @Query("SELECT docId FROM pages WHERE id = :pageId")
    suspend fun pageDoc(pageId: Long): Long

    @Insert suspend fun insertPages(pages: List<Page>): List<Long>
    @Update suspend fun updatePages(pages: List<Page>)
    @Update suspend fun updatePage(page: Page)
    @Delete suspend fun deletePage(page: Page)

    @Query("SELECT * FROM folders ORDER BY name")
    fun folders(): Flow<List<Folder>>
    @Insert suspend fun insertFolder(f: Folder): Long
    @Query("SELECT * FROM folders WHERE name = :name LIMIT 1") suspend fun folderByName(name: String): Folder?
    @Update suspend fun updateFolder(f: Folder)
    @Delete suspend fun deleteFolder(f: Folder)
    @Query("UPDATE docs SET folderId = NULL WHERE folderId = :folderId")
    suspend fun unfolder(folderId: Long)

    @Query("SELECT * FROM tags ORDER BY name")
    fun tags(): Flow<List<Tag>>
    @Insert(onConflict = OnConflictStrategy.IGNORE) suspend fun insertTag(t: Tag): Long
    @Query("SELECT * FROM tags WHERE name = :name") suspend fun tagByName(name: String): Tag?
    @Insert(onConflict = OnConflictStrategy.IGNORE) suspend fun tagDoc(dt: DocTag)
    @Query("DELETE FROM doc_tags WHERE docId = :docId AND tagId = :tagId") suspend fun untagDoc(docId: Long, tagId: Long)
    @Query("DELETE FROM tags WHERE id NOT IN (SELECT tagId FROM doc_tags)") suspend fun pruneTags()

    @Query("DELETE FROM doc_fts WHERE rowid = :id") suspend fun deleteFts(id: Long)
    @Insert(onConflict = OnConflictStrategy.REPLACE) suspend fun insertFts(f: DocFts)
    @Query("SELECT rowid FROM doc_fts WHERE doc_fts MATCH :q")
    suspend fun search(q: String): List<Long>
    @Query("SELECT snippet(doc_fts, '[', ']', '…', -1, 12) FROM doc_fts WHERE rowid = :id AND doc_fts MATCH :q")
    suspend fun snippet(id: Long, q: String): String?

    @Query("SELECT * FROM codes ORDER BY time DESC LIMIT 200") fun codes(): Flow<List<CodeItem>>
    @Insert suspend fun insertCode(c: CodeItem): Long
    @Query("DELETE FROM codes") suspend fun clearCodes()
}

@Database(entities = [Doc::class, Page::class, Folder::class, Tag::class, DocTag::class, DocFts::class, CodeItem::class], version = 1, exportSchema = false)
abstract class AppDb : RoomDatabase() {
    abstract fun dao(): DocDao

    companion object {
        const val NAME = "mishha.db"
        @Volatile private var instance: AppDb? = null
        fun get(context: Context): AppDb = instance ?: synchronized(this) {
            instance ?: Room.databaseBuilder(context.applicationContext, AppDb::class.java, NAME)
                .fallbackToDestructiveMigrationOnDowngrade()
                .build().also { instance = it }
        }
        fun close() { synchronized(this) { instance?.close(); instance = null } }
    }
}
