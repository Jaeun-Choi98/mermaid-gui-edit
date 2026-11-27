package controller

import (
	"errors"
	"net/http"

	"pjt/internal/service"
	"pjt/internal/transport/http-rest/http-utils/httperr"
	"pjt/internal/transport/http-rest/request"
	"pjt/internal/transport/http-rest/response"

	"github.com/gin-gonic/gin"
)

// 가져오기 요청 본문 최대 크기 (다이어그램 1000개 × 코드 최대 200KB 를 넉넉히 넘지 않는 선)
const maxImportBodyBytes = 64 << 20

// GET /api/diagrams
func (c *Controller) HandleListDiagrams(ctx *gin.Context) {
	diagrams, err := c.ApiService.ListDiagrams(userID(ctx))
	if err != nil {
		ctx.Error(toHttpErr(err))
		return
	}
	ctx.JSON(http.StatusOK, response.SUCCESS.Add(response.ToDiagramSummaries(diagrams)))
}

// GET /api/diagrams/:id
func (c *Controller) HandleGetDiagram(ctx *gin.Context) {
	d, err := c.ApiService.GetDiagram(userID(ctx), ctx.Param("id"))
	if err != nil {
		ctx.Error(toHttpErr(err))
		return
	}
	ctx.JSON(http.StatusOK, response.SUCCESS.Add(response.ToDiagramDetail(d)))
}

// POST /api/diagrams
func (c *Controller) HandleCreateDiagram(ctx *gin.Context) {
	var req request.DiagramRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.Error(httperr.BADREQUEST.Add(err, response.INVAILD_DATA))
		return
	}
	d, err := c.ApiService.CreateDiagram(userID(ctx), req.Title, req.Type, req.Code)
	if err != nil {
		ctx.Error(toHttpErr(err))
		return
	}
	ctx.JSON(http.StatusOK, response.SUCCESS.Add(response.ToDiagramDetail(d)))
}

// PUT /api/diagrams/:id
func (c *Controller) HandleUpdateDiagram(ctx *gin.Context) {
	var req request.DiagramRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.Error(httperr.BADREQUEST.Add(err, response.INVAILD_DATA))
		return
	}
	d, err := c.ApiService.UpdateDiagram(userID(ctx), ctx.Param("id"), req.Title, req.Type, req.Code)
	if err != nil {
		ctx.Error(toHttpErr(err))
		return
	}
	ctx.JSON(http.StatusOK, response.SUCCESS.Add(response.ToDiagramDetail(d)))
}

// DELETE /api/diagrams/:id
func (c *Controller) HandleDeleteDiagram(ctx *gin.Context) {
	if err := c.ApiService.DeleteDiagram(userID(ctx), ctx.Param("id")); err != nil {
		ctx.Error(toHttpErr(err))
		return
	}
	ctx.JSON(http.StatusOK, response.SUCCESS)
}

// GET /api/diagrams/export
func (c *Controller) HandleExportDiagrams(ctx *gin.Context) {
	diagrams, err := c.ApiService.ExportDiagrams(userID(ctx))
	if err != nil {
		ctx.Error(toHttpErr(err))
		return
	}
	details := make([]response.DiagramDetail, 0, len(diagrams))
	for i := range diagrams {
		details = append(details, response.ToDiagramDetail(&diagrams[i]))
	}
	ctx.JSON(http.StatusOK, response.SUCCESS.Add(details))
}

// POST /api/diagrams/import
// 본문: [{ "title", "type", "code" }, ...]. 그 밖의 필드(id, createdAt 등)는 무시하고 새로 만든다.
func (c *Controller) HandleImportDiagrams(ctx *gin.Context) {
	ctx.Request.Body = http.MaxBytesReader(ctx.Writer, ctx.Request.Body, maxImportBodyBytes)
	var req []request.DiagramRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.Error(httperr.BADREQUEST.Add(err, response.INVAILD_DATA))
		return
	}
	items := make([]service.DiagramInput, 0, len(req))
	for _, r := range req {
		items = append(items, service.DiagramInput{Title: r.Title, Type: r.Type, Code: r.Code})
	}
	created, err := c.ApiService.ImportDiagrams(userID(ctx), items)
	if err != nil {
		ctx.Error(toHttpErr(err))
		return
	}
	ctx.JSON(http.StatusOK, response.SUCCESS.Add(response.ToDiagramSummaries(created)))
}

func toHttpErr(err error) *httperr.HttpError {
	switch {
	case errors.Is(err, service.ErrInvalidData):
		return httperr.BADREQUEST.Add(err, response.INVAILD_DATA)
	case errors.Is(err, service.ErrNotExists):
		return httperr.NOT_FOUND.Add(err, response.NOT_EXISTS)
	default:
		return httperr.INNER_ERROR.Add(err, response.FAIL)
	}
}
