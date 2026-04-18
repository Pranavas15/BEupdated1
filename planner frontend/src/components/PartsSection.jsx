export default function PartsSection({
  activeTab,
  partsFormMessage,
  partsFormContext,
  partsPageMode,
  setPartsPageMode,
  loadAllParts,
  partsLoading,
  displayedParts,
  editingPart,
  editName,
  setEditName,
  editCompanyCode,
  setEditCompanyCode,
  editThickness,
  setEditThickness,
  editBomQty,
  setEditBomQty,
  editParentId,
  setEditParentId,
  setEditDesignFile,
  openPreview,
  openDesign,
  deleteDesignForPart,
  inlineDesignPartId,
  setInlineDesignFile,
  submitInlineDesignUpload,
  cancelInlineDesignUpload,
  startInlineDesignUpload,
  changePartsPage,
  partsPage,
  partsTotalPages,
  saveEditPart,
  cancelEditPart,
  startEditPart,
  deletePart,
  openSubpartsViewer,
  partResponseText,
  searchBy,
  setSearchBy,
  searchText,
  setSearchText,
  partsCompanyCodeFilter,
  setPartsCompanyCodeFilter,
  availableCompanyCodes,
  thicknessSort,
  setThicknessSort,
  runSearch,
  newPartName,
  setNewPartName,
  newPartCompanyCode,
  setNewPartCompanyCode,
  newPartThickness,
  setNewPartThickness,
  newPartParentId,
  setNewPartParentId,
  newPartDesignFile,
  setNewPartDesignFile,
  newPartSubpartsJson,
  setNewPartSubpartsJson,
  newPartSubparts,
  addNewPartSubpartRow,
  updateNewPartSubpartRow,
  removeNewPartSubpartRow,
  submitNewPart,
  newSubpartParentInput,
  setNewSubpartParentInput,
  newSubpartName,
  setNewSubpartName,
  newSubpartThickness,
  setNewSubpartThickness,
  newSubpartBomQty,
  setNewSubpartBomQty,
  newSubpartDesignFile,
  setNewSubpartDesignFile,
  submitNewSubpart,
  designPartId,
  setDesignPartId,
  designPartOptions,
  designFile,
  setDesignFile,
  uploadDesignFile,
}) {
  if (activeTab !== "parts") {
    return null;
  }

  function renderNotice(expectedContext) {
    if (!partsFormMessage.text || partsFormContext !== expectedContext) {
      return null;
    }
    return (
      <section className={`notice ${partsFormMessage.type}`}>
        {partsFormMessage.text}
      </section>
    );
  }

  return (
    <>
      {partsPageMode === "results" && (
        <>
          <section className="card">
            {renderNotice("partsTable")}
            <div className="actions">
              <button
                className="secondary"
                onClick={() => setPartsPageMode("manage")}
              >
                Back To Parts Manager
              </button>
              <button
                className="secondary"
                onClick={loadAllParts}
                disabled={partsLoading}
              >
                Refresh Results
              </button>
            </div>
          </section>

          <section className="card reportSection">
            <div className="reportSectionHeader">
              <h2>Parts List</h2>
            </div>
            <div className="tableWrap">
              <table className="reportTable">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Part Number</th>
                    <th>Thickness</th>
                    <th>BOM Qty</th>
                    <th>Parent ID</th>
                    <th>Design</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedParts.map((part) => {
                    const isEditing = editingPart && editingPart.id === part.id;
                    return (
                      <tr key={`${part.id}-${part.level}`}>
                        <td>{part.id}</td>
                        <td>
                          {isEditing ? (
                            <input
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                            />
                          ) : (
                            `${"  ".repeat(part.level)}${part.name}`
                          )}
                        </td>
                        <td>{part.partNumber}</td>
                        <td>
                          {isEditing ? (
                            <input
                              value={editThickness}
                              onChange={(e) => setEditThickness(e.target.value)}
                              placeholder="10 or 10mm"
                            />
                          ) : (
                            part.thickness
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <input
                              type="number"
                              min="0.001"
                              step="0.001"
                              value={editBomQty}
                              onChange={(e) => setEditBomQty(e.target.value)}
                              placeholder={
                                part.parentId != null ? "1" : "optional"
                              }
                            />
                          ) : (
                            (part.bomQty ?? "-")
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <input
                              value={editParentId}
                              onChange={(e) => setEditParentId(e.target.value)}
                              placeholder="blank for root"
                            />
                          ) : (
                            (part.parentId ?? "-")
                          )}
                        </td>
                        <td>
                          <button
                            className="secondary"
                            onClick={() => openPreview(part, "parts")}
                            disabled={partsLoading}
                          >
                            View
                          </button>
                        </td>
                        <td>
                          <div className="actions">
                            {isEditing ? (
                              <>
                                <button
                                  onClick={saveEditPart}
                                  disabled={partsLoading}
                                >
                                  {partsLoading ? "Saving..." : "Save"}
                                </button>
                                <button
                                  className="secondary"
                                  onClick={cancelEditPart}
                                  disabled={partsLoading}
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  className="secondary"
                                  onClick={() => openSubpartsViewer(part)}
                                >
                                  Subparts
                                </button>
                                <button
                                  className="secondary"
                                  onClick={() => startEditPart(part)}
                                  disabled={partsLoading}
                                >
                                  Edit
                                </button>
                                <button
                                  className="danger"
                                  onClick={() => deletePart(part.id)}
                                  disabled={partsLoading}
                                >
                                  Delete
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {displayedParts.length === 0 && (
                    <tr>
                      <td colSpan="8">No parts found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
              {partsTotalPages > 1 && (
                <div
                  className="actions"
                  style={{ marginTop: "1rem", justifyContent: "center" }}
                >
                  <button
                    className="secondary"
                    onClick={() => changePartsPage(partsPage - 1)}
                    disabled={partsPage <= 0 || partsLoading}
                  >
                    Previous Page
                  </button>
                  <span style={{ alignSelf: "center" }}>
                    Page {partsPage + 1} of {partsTotalPages}
                  </span>
                  <button
                    className="secondary"
                    onClick={() => changePartsPage(partsPage + 1)}
                    disabled={partsPage >= partsTotalPages - 1 || partsLoading}
                  >
                    Next Page
                  </button>
                </div>
              )}
            </div>
          </section>
        </>
      )}
      {partsPageMode === "manage" && (
        <>
          <section className="card">
            <h2>Search Parts</h2>
            {renderNotice("searchParts")}
            <div className="grid">
              <label>
                Search By
                <select
                  value={searchBy}
                  onChange={(e) => setSearchBy(e.target.value)}
                >
                  <option value="all">All</option>
                  <option value="name">Name</option>
                  <option value="id">ID</option>
                  <option value="thickness">Thickness</option>
                </select>
              </label>
              <label>
                Search Text
                <input
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Enter value"
                />
              </label>
              <label>
                Sort By Thickness
                <select
                  value={thicknessSort}
                  onChange={(e) => setThicknessSort(e.target.value)}
                >
                  <option value="none">None</option>
                  <option value="asc">Ascending</option>
                  <option value="desc">Descending</option>
                </select>
              </label>
              <label>
                Company Code
                <select
                  value={partsCompanyCodeFilter}
                  onChange={(e) => setPartsCompanyCodeFilter(e.target.value)}
                >
                  <option value="">Select company code</option>
                  {availableCompanyCodes.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="actions">
              <button onClick={loadAllParts} disabled={partsLoading}>
                {partsLoading ? "Loading..." : "Load All Parts"}
              </button>
              <button onClick={runSearch} disabled={partsLoading}>
                {partsLoading ? "Searching..." : "Search"}
              </button>
            </div>
          </section>

          <section className="card">
            <h2>Add Part</h2>
            {renderNotice("addPart")}
            <div className="grid">
              <label>
                Name
                <input
                  value={newPartName}
                  onChange={(e) => setNewPartName(e.target.value)}
                  placeholder="Bracket A"
                />
              </label>
              <label>
                Company Code
                <input
                  value={newPartCompanyCode}
                  onChange={(e) =>
                    setNewPartCompanyCode(e.target.value.toUpperCase())
                  }
                  placeholder="BE"
                />
              </label>
              <label>
                Thickness
                <input
                  value={newPartThickness}
                  onChange={(e) => setNewPartThickness(e.target.value)}
                  placeholder="10mm"
                />
              </label>
              <label>
                Design File
                <input
                  type="file"
                  accept=".dwg,.dxf,.pdf"
                  onChange={(e) =>
                    setNewPartDesignFile(
                      e.target.files && e.target.files[0]
                        ? e.target.files[0]
                        : null,
                    )
                  }
                />
              </label>
            </div>

            <h3>Subparts</h3>
            <div className="qtyList">
              {newPartSubparts.map((row, index) => (
                <div className="card" key={`new-part-subpart-${index}`}>
                  <div className="grid">
                    <label>
                      Subpart Name
                      <input
                        value={row.name}
                        onChange={(e) =>
                          updateNewPartSubpartRow(index, "name", e.target.value)
                        }
                        placeholder="Shaft C"
                      />
                    </label>
                    <label>
                      Thickness
                      <input
                        value={row.thickness}
                        onChange={(e) =>
                          updateNewPartSubpartRow(
                            index,
                            "thickness",
                            e.target.value,
                          )
                        }
                        placeholder="6mm"
                      />
                    </label>
                    <label>
                      BOM Qty
                      <input
                        type="number"
                        min="0.001"
                        step="0.001"
                        value={row.bomQty}
                        onChange={(e) =>
                          updateNewPartSubpartRow(
                            index,
                            "bomQty",
                            e.target.value,
                          )
                        }
                        placeholder="1"
                      />
                    </label>
                  </div>
                  <div className="actions">
                    {index === newPartSubparts.length - 1 && (
                      <button
                        type="button"
                        className="secondary"
                        onClick={addNewPartSubpartRow}
                      >
                        Add
                      </button>
                    )}
                    {newPartSubparts.length > 1 && (
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => removeNewPartSubpartRow(index)}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <button onClick={submitNewPart} disabled={partsLoading}>
              {partsLoading ? "Saving..." : "Add Part"}
            </button>
          </section>

          <section className="card">
            <h2>Add Subpart</h2>
            {renderNotice("addSubpart")}
            <div className="grid">
              <label>
                Parent
                <input
                  value={newSubpartParentInput}
                  onChange={(e) => setNewSubpartParentInput(e.target.value)}
                  placeholder="1 or Engine"
                />
              </label>
              <label>
                Subpart Name
                <input
                  value={newSubpartName}
                  onChange={(e) => setNewSubpartName(e.target.value)}
                  placeholder="Shaft C"
                />
              </label>
              <label>
                Thickness
                <input
                  value={newSubpartThickness}
                  onChange={(e) => setNewSubpartThickness(e.target.value)}
                  placeholder="6mm"
                />
              </label>
              <label>
                BOM Qty
                <input
                  value={newSubpartBomQty}
                  onChange={(e) => setNewSubpartBomQty(e.target.value)}
                  type="number"
                  min="0.001"
                  step="0.001"
                  placeholder="1"
                />
              </label>
              <label>
                Design File
                <input
                  type="file"
                  accept=".dwg,.dxf,.pdf"
                  onChange={(e) =>
                    setNewSubpartDesignFile(
                      e.target.files && e.target.files[0]
                        ? e.target.files[0]
                        : null,
                    )
                  }
                />
              </label>
            </div>
            <button onClick={submitNewSubpart} disabled={partsLoading}>
              {partsLoading ? "Saving..." : "Add Subpart"}
            </button>
          </section>

          <section className="card">
            <h2>Attach Design</h2>
            {renderNotice("attachDesign")}
            <div className="grid">
              <label>
                Part
                <select
                  value={designPartId}
                  onChange={(e) => setDesignPartId(e.target.value)}
                >
                  <option value="">Select part</option>
                  {designPartOptions.map((part) => (
                    <option key={part.id} value={part.id}>
                      {part.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Design File
                <input
                  type="file"
                  accept=".dwg,.dxf,.pdf"
                  onChange={(e) =>
                    setDesignFile(
                      e.target.files && e.target.files[0]
                        ? e.target.files[0]
                        : null,
                    )
                  }
                />
              </label>
            </div>
            <button onClick={uploadDesignFile} disabled={partsLoading}>
              {partsLoading ? "Uploading..." : "Upload Design"}
            </button>
          </section>
        </>
      )}
    </>
  );
}
